import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExtractionInput, ExtractionResult } from '@applyalert/contracts';
import { ExtractionResultSchema } from '@applyalert/validation';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { OBJECT_STORAGE, type ObjectStorage } from '../../../storage/object-storage.interface';
import { ExtractionProvider, ExtractionContext, RawAiResult } from './extraction-provider.interface';
import { buildExtractionPrompt } from '../prompts/opportunity-extraction';

/** Keeps very long pages from running up the AI bill; details appear well before this. */
const MAX_SOURCE_CHARS = 60_000;

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
/** Tried in order: popular models are often briefly overloaded, above all on free tiers. */
const DEFAULT_MODELS = { gemini: 'gemini-3.8-flash,gemini-3.5-flash-lite', openai: 'gpt-6-luna' };

/** The first round moves on quickly from a busy model; the second waits for a slow one. */
const ROUND_TIMEOUTS_MS = [12_000, 30_000];

/** Overloaded, rate limited or unreachable, so another model or attempt may work. */
function isTemporary(error: unknown): boolean {
  if (error instanceof OpenAI.APIConnectionError) return true; // Includes timeouts
  return error instanceof OpenAI.APIError && (error.status === 429 || (error.status ?? 0) >= 500);
}

/** Works with OpenAI, and with Gemini through its OpenAI-compatible API. */
@Injectable()
export class OpenAiExtractionProvider implements ExtractionProvider {
  private readonly logger = new Logger(OpenAiExtractionProvider.name);
  private readonly client: OpenAI | null;
  private readonly provider: 'gemini' | 'openai';
  private readonly models: string[];

  constructor(
    config: ConfigService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {
    const geminiKey = config.get<string>('GEMINI_API_KEY');
    const apiKey = geminiKey || config.get<string>('OPENAI_API_KEY');
    this.provider = geminiKey ? 'gemini' : 'openai';
    this.models = (config.get<string>('AI_MODEL') || DEFAULT_MODELS[this.provider]).split(',').map((m) => m.trim());
    this.client = apiKey
      ? new OpenAI({ apiKey, baseURL: geminiKey ? GEMINI_BASE_URL : undefined, maxRetries: 0 })
      : null;
    this.logger.log(this.client ? `AI import uses ${this.provider} (${this.models.join(', then ')})` : 'AI import is off: no API key is set');
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async extract(input: ExtractionInput, context: ExtractionContext): Promise<RawAiResult> {
    if (!this.client) throw new Error('No AI API key is set');
    this.logger.debug(`Starting AI extraction for import: ${input.importId}, context: ${context.extractionId}`);

    const userContent = await this.buildUserContent(input);

    let lastError: unknown;
    const models = [...this.models].sort((a, b) => Number(b === context.firstModel) - Number(a === context.firstModel));
    const attempts = ROUND_TIMEOUTS_MS.flatMap((timeout) => models.map((model) => ({ model, timeout })));
    for (const { model, timeout } of attempts) {
      try {
        const completion = await this.client.chat.completions.parse({
          model,
          messages: [
            { role: 'system', content: buildExtractionPrompt(new Date().toISOString().slice(0, 10)) },
            { role: 'user', content: userContent },
          ],
          response_format: zodResponseFormat(ExtractionResultSchema, 'extraction_result'),
        }, { timeout });
        const result = completion.choices[0]?.message?.parsed;
        if (!result) throw new Error('The AI returned an empty or invalid structured output.');
        return { result: result as ExtractionResult, provider: this.provider, model };
      } catch (error) {
        if (!isTemporary(error)) throw error;
        this.logger.warn(`${model} is unavailable: ${error instanceof Error ? error.message : error}`);
        lastError = error;
      }
    }
    throw lastError;
  }

  private async buildUserContent(input: ExtractionInput): Promise<OpenAI.Chat.ChatCompletionContentPart[]> {
    if (input.imageReference && input.imageMetadata) {
      const image = await this.storage.getObject(input.imageReference);
      if (!image) throw new Error(`Stored image is missing for import ${input.importId}`);
      return [
        { type: 'text', text: 'Please extract information from the following image of an opportunity.' },
        {
          type: 'image_url',
          image_url: { url: `data:${input.imageMetadata.mimeType};base64,${image.toString('base64')}` },
        },
      ];
    }
    if (!input.text?.trim()) {
      throw new Error(`No readable text in import ${input.importId} (possibly a scanned PDF)`);
    }
    return [{ type: 'text', text: this.buildUserPrompt(input) }];
  }

  private buildUserPrompt(input: ExtractionInput): string {
    let content = 'Please extract information from the following source material:\n\n';

    if (input.sourceUrl) {
      content += `URL: ${input.sourceUrl}\n`;
    }
    if (input.title) {
      content += `Title: ${input.title}\n`;
    }

    content += '\n--- SOURCE TEXT START ---\n';
    
    if (input.sections && input.sections.length > 0) {
      for (const section of input.sections) {
        if (section.heading) {
          content += `\n[${section.heading}]\n`;
        }
        content += `${section.text}\n`;
      }
    } else if (input.text) {
      content += `${input.text}\n`;
    }
    
    return `${content.slice(0, MAX_SOURCE_CHARS)}\n--- SOURCE TEXT END ---\n`;
  }
}
