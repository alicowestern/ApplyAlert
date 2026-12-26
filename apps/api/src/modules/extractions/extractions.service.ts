import {
  Injectable,
  Logger,
  Inject,
  HttpException,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import type { Extraction } from '@prisma/client';
import {
  ExtractionInput,
  ExtractionResult,
  ExtractionResponseDto,
  ConfirmExtractionDto,
  Opportunity,
} from '@applyalert/contracts';
import { ImportsService } from '../imports/imports.service';
import { OpportunityMapper } from '../opportunities/opportunity-mapper';
import { ExtractionProvider, EXTRACTION_PROVIDER } from './providers/extraction-provider.interface';
import { EXTRACTION_PROMPT_VERSION, EXTRACTION_SCHEMA_VERSION } from './prompts/opportunity-extraction.v1';
import { parseISO, isValid } from 'date-fns';

/** Longer than the AI provider's own timeouts, so only interrupted work is restarted. */
const STALE_AFTER_MS = 3 * 60 * 1000;

@Injectable()
export class ExtractionsService {
  private readonly logger = new Logger(ExtractionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly importsService: ImportsService,
    private readonly config: ConfigService,
    @Inject(EXTRACTION_PROVIDER) private readonly provider: ExtractionProvider,
  ) {}

  async triggerExtraction(importId: string, userId: string): Promise<Extraction> {
    // Loads the stored source; also rejects imports owned by another user
    const input = await this.importsService.getExtractionInput(userId, importId);

    // 1. Check if extraction already exists
    let extraction = await this.prisma.extraction.findUnique({
      where: { importId },
    });

    if (!extraction) {
      await this.assertWithinDailyLimit(userId);
      extraction = await this.prisma.extraction.create({
        data: {
          importId,
          userId,
          status: 'PENDING',
        },
      });
    }

    // A server restart loses in-flight work; treat old PROCESSING rows as abandoned
    const inProgress =
      extraction.status === 'PROCESSING' &&
      Date.now() - (extraction.processingStartedAt?.getTime() ?? 0) < STALE_AFTER_MS;
    if (inProgress || extraction.status === 'READY_FOR_REVIEW' || extraction.status === 'CONFIRMED') {
      return extraction;
    }

    // 2. Mark as processing
    extraction = await this.prisma.extraction.update({
      where: { id: extraction.id },
      data: {
        status: 'PROCESSING',
        processingStartedAt: new Date(),
        errorCode: null,
        errorMessage: null,
      },
    });

    // 3. Process asynchronously (fire and forget for now, in prod this would be a queue)
    this.processExtraction(extraction.id, input).catch(err => {
      this.logger.error(`Extraction failed for ${extraction.id}: ${err.message}`, err.stack);
    });

    return extraction;
  }

  private async assertWithinDailyLimit(userId: string): Promise<void> {
    const used = await this.prisma.extraction.count({
      where: { userId, createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
    if (used >= this.config.getOrThrow<number>('AI_DAILY_LIMIT')) {
      throw new HttpException(
        { code: 'AI_LIMIT_REACHED', message: 'Daily AI import limit reached. You can still add opportunities manually.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async processExtraction(extractionId: string, input: ExtractionInput) {
    try {
      const rawAiResult = await this.provider.extract(input, {
        extractionId,
        promptVersion: EXTRACTION_PROMPT_VERSION,
        schemaVersion: EXTRACTION_SCHEMA_VERSION,
      });

      // Deterministic validation
      const { finalResult, warnings, confidenceLevel } = this.validateAndScoreResult(rawAiResult.result);

      await this.prisma.extraction.update({
        where: { id: extractionId },
        data: {
          status: 'READY_FOR_REVIEW',
          result: finalResult as any,
          warnings,
          confidenceLevel,
          provider: rawAiResult.provider,
          model: rawAiResult.model,
          promptVersion: EXTRACTION_PROMPT_VERSION,
          schemaVersion: EXTRACTION_SCHEMA_VERSION,
          processingCompletedAt: new Date(),
        },
      });
    } catch (error) {
      // Provider errors can contain internal details, so the user gets a generic message
      this.logger.error(`Extraction ${extractionId} failed: ${error instanceof Error ? error.message : error}`);
      await this.prisma.extraction.update({
        where: { id: extractionId },
        data: {
          status: 'FAILED',
          errorCode: 'EXTRACTION_FAILED',
          errorMessage: 'We could not analyze this content. Please try again or enter the details manually.',
          processingCompletedAt: new Date(),
        },
      });
    }
  }

  private validateAndScoreResult(result: ExtractionResult) {
    const warnings: string[] = [];
    let confidenceScore = 1.0; // Base score
    
    // Check primary deadline
    const pd = result.primaryDeadline;
    if (pd) {
      if (pd.date) {
        // Validate date parsing
        const parsedDate = parseISO(pd.date);
        if (!isValid(parsedDate)) {
          // LLM hallucinated a bad date string
          warnings.push('DEADLINE_YEAR_UNCLEAR');
          confidenceScore -= 0.3;
        }
      } else if (pd.kind === 'DATE_ONLY' || pd.kind === 'EXACT_INSTANT') {
        warnings.push('DEADLINE_YEAR_UNCLEAR');
        confidenceScore -= 0.5;
      }
      
      if (!pd.evidence || pd.evidence.length < 5) {
        warnings.push('DEADLINE_EVIDENCE_WEAK');
        confidenceScore -= 0.2;
      }
    } else {
      warnings.push('NO_DEADLINE_FOUND');
      confidenceScore -= 0.4;
    }

    if (result.alternativeDeadlines && result.alternativeDeadlines.length > 0) {
      warnings.push('MULTIPLE_DEADLINES');
      confidenceScore -= 0.2;
    }

    let confidenceLevel = 'HIGH';
    if (confidenceScore < 0.5) confidenceLevel = 'NEEDS_CONFIRMATION';
    else if (confidenceScore < 0.7) confidenceLevel = 'LOW';
    else if (confidenceScore < 0.9) confidenceLevel = 'MEDIUM';

    return { finalResult: result, warnings, confidenceLevel };
  }

  async getExtraction(id: string, userId: string): Promise<ExtractionResponseDto> {
    const ext = await this.prisma.extraction.findUnique({
      where: { id },
    });
    if (!ext || ext.userId !== userId) throw new NotFoundException('Extraction not found');
    return {
      id: ext.id,
      importId: ext.importId,
      status: ext.status as ExtractionResponseDto['status'],
      result: ext.result as unknown as ExtractionResult | null,
      confidenceLevel: ext.confidenceLevel as ExtractionResponseDto['confidenceLevel'],
      warnings: ext.warnings as unknown as ExtractionResponseDto['warnings'],
      errorCode: ext.errorCode,
      errorMessage: ext.errorMessage,
      createdAt: ext.createdAt.toISOString(),
      updatedAt: ext.updatedAt.toISOString(),
      processingStartedAt: ext.processingStartedAt?.toISOString() ?? null,
      processingCompletedAt: ext.processingCompletedAt?.toISOString() ?? null,
    };
  }

  async confirmExtraction(id: string, userId: string, dto: ConfirmExtractionDto): Promise<Opportunity> {
    const extraction = await this.prisma.extraction.findUnique({
      where: { id },
      include: { import: true },
    });

    if (!extraction || extraction.userId !== userId) throw new NotFoundException('Extraction not found');
    if (extraction.status !== 'READY_FOR_REVIEW') {
      throw new BadRequestException('Extraction is not ready for review');
    }

    // Wrap in transaction: create Opportunity + Source + Deadline
    const opportunity = await this.prisma.$transaction(async (tx) => {
      // Only one request can claim it, so a double tap can't create two opportunities
      const { count } = await tx.extraction.updateMany({
        where: { id, status: 'READY_FOR_REVIEW' },
        data: { status: 'CONFIRMED' },
      });
      if (count === 0) throw new BadRequestException('This import was already saved');

      const opp = await tx.opportunity.create({
        data: {
          userId,
          title: dto.title,
          organization: dto.organization,
          opportunityType: dto.opportunityType,
          summary: dto.summary,
          location: dto.location,
          fundingIsFunded: dto.funding?.isFunded ?? null,
          fundingDetails: dto.funding?.details ?? null,
          applicationUrl: dto.applicationUrl,
          status: 'SAVED',
          source: {
            create: {
              type: extraction.import.inputType,
              url: extraction.import.finalUrl || extraction.import.originalUrl,
              rawText: extraction.import.originalText,
              fileName: extraction.import.fileName,
              mimeType: extraction.import.mimeType,
              fileRef: extraction.import.storageKey,
              importedAt: extraction.import.createdAt,
            }
          },
          deadline: {
            create: {
              kind: dto.deadline.kind,
              originalText: dto.deadline.originalText,
              localDate: dto.deadline.localDate,
              localTime: dto.deadline.localTime,
              timezone: dto.deadline.timezone,
              utcInstant: dto.deadline.utcInstant ? new Date(dto.deadline.utcInstant) : null,
              confidence: dto.deadline.confidence,
              userConfirmed: dto.deadline.userConfirmed,
              evidence: dto.deadline.evidence,
              alternativeCandidates: [...dto.deadline.alternativeCandidates],
            }
          }
        },
        include: {
          source: true,
          deadline: true,
        }
      });

      return opp;
    });

    return OpportunityMapper.toDomain(opportunity);
  }
}
