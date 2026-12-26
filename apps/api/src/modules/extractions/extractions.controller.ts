import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  ApiResponse,
  ConfirmExtractionDto,
  ConfirmExtractionResponseDto,
  ExtractionResponseDto,
} from '@applyalert/contracts';
import { ConfirmExtractionDtoSchema } from '@applyalert/validation';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ExampleBody } from '../../common/docs/body-examples';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthenticatedUser } from '../auth/auth.guard';
import { ExtractionsService } from './extractions.service';

@ApiTags('extractions')
@Controller({ version: '1' })
export class ExtractionsController {
  constructor(private readonly extractionsService: ExtractionsService) {}

  @Post('imports/:importId/extract')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) // Each call costs AI credit
  @ApiOperation({ summary: 'Trigger AI extraction for an import' })
  async triggerExtraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('importId') importId: string,
  ): Promise<ApiResponse<{ id: string; status: string }>> {
    const extraction = await this.extractionsService.triggerExtraction(importId, user.id);
    return { success: true, data: { id: extraction.id, status: extraction.status }, error: null };
  }

  @Get('extractions/:id')
  @ApiOperation({ summary: 'Get extraction status and results' })
  async getExtraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ApiResponse<ExtractionResponseDto>> {
    return { success: true, data: await this.extractionsService.getExtraction(id, user.id), error: null };
  }

  @Post('extractions/:id/confirm')
  @ApiOperation({ summary: 'Confirm extraction and create Opportunity' })
  @ExampleBody('confirmExtraction')
  async confirmExtraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ConfirmExtractionDtoSchema)) dto: ConfirmExtractionDto,
  ): Promise<ApiResponse<ConfirmExtractionResponseDto>> {
    const opportunity = await this.extractionsService.confirmExtraction(id, user.id, dto);
    return { success: true, data: { opportunity }, error: null };
  }
}
