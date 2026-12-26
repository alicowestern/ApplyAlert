import { Module } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { ExtractionsController } from './extractions.controller';
import { ExtractionsService } from './extractions.service';
import { OpenAiExtractionProvider } from './providers/openai-extraction.provider';
import { EXTRACTION_PROVIDER } from './providers/extraction-provider.interface';

@Module({
  imports: [ImportsModule],
  controllers: [ExtractionsController],
  providers: [
    ExtractionsService,
    {
      provide: EXTRACTION_PROVIDER,
      useClass: OpenAiExtractionProvider,
    },
  ],
  exports: [ExtractionsService],
})
export class ExtractionsModule {}
