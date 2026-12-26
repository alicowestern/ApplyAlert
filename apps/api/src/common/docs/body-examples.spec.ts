import * as v from '@applyalert/validation';
import type { ZodTypeAny } from 'zod';
import { BODY_EXAMPLES } from './body-examples';

const schemas: Record<keyof typeof BODY_EXAMPLES, ZodTypeAny> = {
  register: v.RegisterSchema,
  login: v.LoginSchema,
  deleteAccount: v.DeleteAccountSchema,
  passwordResetRequest: v.PasswordResetRequestSchema,
  passwordResetConfirm: v.PasswordResetConfirmSchema,
  linkedInExchange: v.LinkedInExchangeSchema,
  createOpportunity: v.CreateOpportunityDtoSchema,
  updateOpportunity: v.UpdateOpportunityDtoSchema,
  updateStatus: v.UpdateStatusDtoSchema,
  textImport: v.CreateTextImportSchema,
  urlImport: v.CreateUrlImportSchema,
  confirmExtraction: v.ConfirmExtractionDtoSchema,
};

describe('API docs body examples', () => {
  it.each(Object.entries(schemas))('%s is accepted unchanged by its schema', (name, schema) => {
    const example = BODY_EXAMPLES[name as keyof typeof BODY_EXAMPLES];
    expect(schema.parse(example)).toEqual(example);
  });
});
