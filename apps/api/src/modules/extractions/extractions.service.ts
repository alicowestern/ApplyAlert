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
import { ExtractionProvider, EXTRACTION_PROVIDER, type RawAiResult } from './providers/extraction-provider.interface';
import { EXTRACTION_PROMPT_VERSION, EXTRACTION_SCHEMA_VERSION } from './prompts/opportunity-extraction';
import { needsDeadline, withOtherPages, takeDeadline } from './related-deadline';
import { verifyExtraction } from './verify-extraction';

/** Longer than the AI provider's own timeouts, so only interrupted work is restarted. */
const STALE_AFTER_MS = 3 * 60 * 1000;
/** After a slow first answer, a second look could outlast STALE_AFTER_MS. */
const SECOND_LOOK_WITHIN_MS = 45 * 1000;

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
      this.assertConfigured();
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

  private assertConfigured(): void {
    if (this.provider.isConfigured()) return;
    throw new HttpException(
      { code: 'AI_NOT_CONFIGURED', message: 'AI import is not set up yet. You can still add opportunities manually.' },
      HttpStatus.SERVICE_UNAVAILABLE,
    );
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
      const startedAt = Date.now();
      let rawAiResult = await this.askAi(extractionId, input);
      let text = input.imageReference ? null : (input.text ?? '');
      let fromOtherPage = false;

      if (needsDeadline(rawAiResult.result) && Date.now() - startedAt < SECOND_LOOK_WITHIN_MS) {
        const found = await this.lookOnOtherPages(extractionId, input, rawAiResult);
        if (found) {
          ({ rawAiResult, text } = found);
          fromOtherPage = true;
        }
      }

      const { result, warnings, confidenceLevel } = verifyExtraction(rawAiResult.result, {
        text,
        fromOtherPage,
        pageUrl: input.finalUrl ?? input.sourceUrl,
        today: new Date().toISOString().slice(0, 10),
      });

      await this.prisma.extraction.update({
        where: { id: extractionId },
        data: {
          status: 'READY_FOR_REVIEW',
          result: result as any,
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
      const status = (error as { status?: number })?.status;
      const busy = status === 429 || status === 503;
      await this.prisma.extraction.update({
        where: { id: extractionId },
        data: {
          status: 'FAILED',
          errorCode: busy ? 'EXTRACTION_RATE_LIMITED' : 'EXTRACTION_FAILED',
          errorMessage: busy
            ? 'The AI is busy right now. Please try again in a minute, or enter the details manually.'
            : 'We could not analyze this content. Please try again or enter the details manually.',
          processingCompletedAt: new Date(),
        },
      });
    }
  }

  private askAi(extractionId: string, input: ExtractionInput): Promise<RawAiResult> {
    return this.provider.extract(input, {
      extractionId,
      promptVersion: EXTRACTION_PROMPT_VERSION,
      schemaVersion: EXTRACTION_SCHEMA_VERSION,
    });
  }

  /** Null when the other pages do not help, so the first answer stands. */
  private async lookOnOtherPages(extractionId: string, input: ExtractionInput, first: RawAiResult) {
    const pages = await this.importsService.readRelatedPages(input);
    if (pages.length === 0) return null;
    try {
      const text = withOtherPages(input.text ?? '', pages);
      const second = await this.askAi(extractionId, { ...input, text, sections: [] });
      const result = takeDeadline(first.result, second.result, text);
      // The first page may have been shortened for the AI, but its links still count as known
      return result && { rawAiResult: { ...second, result }, text: `${input.text ?? ''}\n\n${text}` };
    } catch (error) {
      this.logger.warn(`Second look for ${extractionId} failed: ${error instanceof Error ? error.message : error}`);
      return null;
    }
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
