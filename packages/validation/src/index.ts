/**
 * @applyalert/validation
 *
 * Shared Zod validation schemas for runtime validation
 * of domain types and API payloads.
 */

export {
  DeadlineKindSchema,
  DeadlineSchema,
  type ValidatedDeadline,
} from './schemas/deadline';

export {
  OpportunityTypeSchema,
  ApplicationStatusSchema,
  FundingInfoSchema,
  SourceContentTypeSchema,
  OpportunitySourceSchema,
  OpportunitySchema,
  type ValidatedOpportunity,
} from './schemas/opportunity';

export {
  CreateOpportunityDtoSchema,
  UpdateOpportunityDtoSchema,
  UpdateStatusDtoSchema,
  ListOpportunitiesQuerySchema,
} from './schemas/api';

export {
  ImportStatusSchema,
  ImportInputTypeSchema,
  CreateTextImportSchema,
  CreateUrlImportSchema,
  ListImportsQuerySchema,
} from './schemas/imports';

export {
  ExtractionStatusSchema,
  ExtractionErrorCodeSchema,
  ExtractionWarningCodeSchema,
  ExtractedDeadlineCandidateSchema,
  ExtractionResultSchema,
  ConfirmExtractionDtoSchema,
} from './schemas/extractions';


export {
  PASSWORD_MIN_LENGTH,
  RegisterSchema,
  LoginSchema,
  SocialProviderSchema,
  SocialExchangeSchema,
  SocialChallengeSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmSchema,
  DeleteAccountSchema,
} from './schemas/auth';
