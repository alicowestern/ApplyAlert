import { ApiBody } from '@nestjs/swagger';

const deadline = {
  kind: 'DATE_ONLY',
  originalText: 'Applications close 30 June 2027',
  localDate: '2027-06-30',
  localTime: null,
  timezone: null,
  utcInstant: null,
  confidence: 1,
  userConfirmed: true,
  evidence: null,
  alternativeCandidates: [],
};

const details = {
  title: 'Example Scholarship',
  organization: 'Example University',
  opportunityType: 'SCHOLARSHIP',
  summary: null,
  location: null,
  funding: null,
  applicationUrl: 'https://example.com/apply',
  deadline,
};

/**
 * Bodies shown in the API docs, ready to send. Bodies are validated with Zod,
 * which Swagger cannot see. body-examples.spec.ts checks them against the schemas.
 */
export const BODY_EXAMPLES = {
  register: { email: 'you@example.com', password: 'choose-a-password' },
  // The account created by `pnpm db:seed`; the docs are not served in production
  login: { email: 'dev@applyalert.local', password: 'password123' },
  deleteAccount: { password: 'your-password' },
  passwordResetRequest: { email: 'you@example.com' },
  passwordResetConfirm: { email: 'you@example.com', code: '12345678', password: 'choose-a-password' },
  linkedInExchange: { code: 'one-time-code-from-the-redirect', verifier: 'v'.repeat(43) },
  createOpportunity: {
    ...details,
    status: 'SAVED',
    source: {
      type: 'MANUAL',
      url: null,
      rawText: null,
      fileName: null,
      mimeType: null,
      fileRef: null,
      importedAt: '2027-01-01T00:00:00.000Z',
    },
  },
  updateOpportunity: { title: 'New title' },
  updateStatus: { status: 'PREPARING' },
  textImport: { text: 'Example Scholarship. Applications close 30 June 2027.' },
  urlImport: { url: 'https://example.com/scholarship' },
  confirmExtraction: details,
};

/** Adds an editable request body to the endpoint in the API docs. */
export const ExampleBody = (name: keyof typeof BODY_EXAMPLES) =>
  ApiBody({ schema: { type: 'object', example: BODY_EXAMPLES[name] } });
