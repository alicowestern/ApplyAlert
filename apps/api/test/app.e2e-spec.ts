/**
 * Drives the real HTTP app against a real PostgreSQL database (DATABASE_URL,
 * with migrations applied). Only Google, LinkedIn and the AI are faked, at `fetch`.
 */
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import request from 'supertest';

const uploadDir = mkdtempSync(join(tmpdir(), 'applyalert-e2e-'));
Object.assign(process.env, {
  TRUST_PROXY_HOPS: '1',
  UPLOAD_DIR: uploadDir,
  GEMINI_API_KEY: 'test-key',
  PUBLIC_API_URL: 'https://api.example.test',
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  LINKEDIN_CLIENT_ID: 'client-id',
  LINKEDIN_CLIENT_SECRET: 'client-secret',
  AI_DAILY_LIMIT: '2',
});

import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const PASSWORD = 'correct horse';
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const uniqueEmail = () => `e2e-${randomUUID()}@example.test`;
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

const deadline = {
  kind: 'DATE_ONLY', originalText: 'Due Jan 10', localDate: '2030-01-10', localTime: null, timezone: null,
  utcInstant: null, confidence: 1, userConfirmed: true, evidence: null, alternativeCandidates: [],
};
const opportunity = (extra: object = {}) => ({
  title: 'Fellowship', organization: null, opportunityType: 'FELLOWSHIP', summary: null, location: null,
  funding: null, applicationUrl: null, status: 'SAVED', deadline,
  source: {
    type: 'MANUAL', url: null, rawText: null, fileName: null, mimeType: null, fileRef: null,
    importedAt: '2026-10-04T00:00:00.000Z',
  },
  ...extra,
});

describe('API (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let socialProfile: Record<string, unknown>;
  let aiRequests: any[];
  let overloadedModel: string | null = null;
  let sendMail: jest.SpyInstance;
  const userIds: string[] = [];
  let ipCounter = 0;

  /** Each call comes from its own IP, so rate limits only matter where tested. */
  const api = (method: 'get' | 'post' | 'patch' | 'delete', path: string, token?: string) => {
    ipCounter += 1;
    const req = request(app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('X-Forwarded-For', `10.1.${ipCounter >> 8}.${ipCounter & 255}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const register = async (email = uniqueEmail()) => {
    const res = await api('post', '/auth/register').send({ email, password: PASSWORD }).expect(201);
    userIds.push(res.body.data.user.id);
    return { token: res.body.data.token as string, id: res.body.data.user.id as string, email };
  };

  beforeAll(async () => {
    jest.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url === 'https://oauth2.googleapis.com/token' || url.includes('linkedin.com/oauth/v2/accessToken')) return json({ access_token: 'social-token' });
      if (url.includes('googleapis.com/v1/userinfo') || url.includes('api.linkedin.com/v2/userinfo')) return json(socialProfile);
      if (url === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions') {
        const body = JSON.parse(String(init?.body));
        aiRequests.push(body);
        if (body.model === overloadedModel) return new Response('{}', { status: 503 });
        const content = JSON.stringify({
          title: 'Rhodes', organization: null, opportunityType: 'SCHOLARSHIP', summary: null, location: null,
          funding: null, applicationUrl: null, alternativeDeadlines: [], eligibility: [], requiredDocuments: [],
          primaryDeadline: {
            date: '2030-01-10', time: null, timezone: null, kind: 'DATE_ONLY', label: null, confidence: 0.9,
            evidence: 'Apply by January 10, 2030',
          },
        });
        return json({
          id: 'x', object: 'chat.completion', created: 0, model: 'm',
          choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content, refusal: null } }],
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    sendMail = jest.spyOn(app.get(MailService), 'send').mockResolvedValue(undefined);
  });

  beforeEach(() => {
    aiRequests = [];
    overloadedModel = null;
    sendMail.mockClear();
  });

  afterAll(async () => {
    // Only remove what this run created
    const where = { userId: { in: userIds } };
    await prisma.opportunity.deleteMany({ where });
    await prisma.import.deleteMany({ where });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
    rmSync(uploadDir, { recursive: true, force: true });
  });

  it('serves the public pages without sign-in', async () => {
    const page = (path: string) => request(app.getHttpServer()).get(path).expect(200).expect('Content-Type', /html/);
    expect((await page('/')).text).toContain('href="/privacy"');
    expect((await page('/privacy')).text).toContain('Deleting your data');
    await request(app.getHttpServer()).get('/api/v1/privacy').expect(404);
  });

  describe('email sign-in', () => {
    it('registers, signs in case-insensitively, and never returns or stores secrets', async () => {
      const { email, id } = await register();
      const res = await api('post', '/auth/login')
        .send({ email: ` ${email.toUpperCase()} `, password: PASSWORD })
        .expect(200);
      expect(res.body.data.user).toEqual({ id, email, displayName: null, hasPassword: true });

      const stored = await prisma.user.findUniqueOrThrow({ where: { id }, include: { sessions: true } });
      expect(stored.passwordHash).not.toContain(PASSWORD);
      expect(stored.sessions.map((s) => s.tokenHash)).toContain(sha256(res.body.data.token));
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const { email } = await register();
      const wrong = await api('post', '/auth/login').send({ email, password: 'nope-nope' }).expect(401);
      const unknown = await api('post', '/auth/login')
        .send({ email: uniqueEmail(), password: 'nope-nope' })
        .expect(401);
      expect(wrong.body.error.message).toBe(unknown.body.error.message);
    });

    it('rejects duplicate emails and weak input', async () => {
      const { email } = await register();
      const dup = await api('post', '/auth/register').send({ email, password: PASSWORD }).expect(409);
      expect(dup.body.error.code).toBe('EMAIL_IN_USE');
      await api('post', '/auth/register').send({ email: uniqueEmail(), password: 'short' }).expect(400);
      await api('post', '/auth/register').send({ email: 'nope', password: PASSWORD }).expect(400);
    });

    it('revokes the session on logout', async () => {
      const { token } = await register();
      await api('get', '/auth/me', token).expect(200);
      await api('post', '/auth/logout', token).expect(204);
      await api('get', '/auth/me', token).expect(401);
    });

    it('rejects expired sessions', async () => {
      const { token, id } = await register();
      await prisma.session.updateMany({ where: { userId: id }, data: { expiresAt: new Date(0) } });
      await api('get', '/auth/me', token).expect(401);
    });

    it('rate-limits password guessing', async () => {
      const guess = async () => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .set('X-Forwarded-For', '10.200.0.1')
          .send({ email: 'x@example.test', password: 'guess' });
        return res.status;
      };
      const statuses = await Promise.all(Array.from({ length: 11 }, guess));
      expect(statuses.sort()).toEqual([...Array(10).fill(401), 429]);
    });
  });

  it('requires sign-in and ignores the old x-dev-user-id header', async () => {
    const { id } = await register();
    for (const path of ['/opportunities', '/imports', '/extractions/x']) {
      await api('get', path).set('x-dev-user-id', id).expect(401);
    }
    await api('get', '/health').expect(200);
  });

  describe('password reset', () => {
    const requestCode = async (email: string) => {
      await api('post', '/auth/password-reset/request').send({ email }).expect(204);
      for (let i = 0; i < 50 && !sendMail.mock.calls.length; i++) await new Promise((r) => setTimeout(r, 50));
      const [to, , text] = sendMail.mock.calls[0];
      expect(to).toBe(email);
      return /\d{8}/.exec(text)![0];
    };
    const confirm = (email: string, code: string) =>
      api('post', '/auth/password-reset/confirm').send({ email, code, password: 'brand new pass' });

    it('sets a new password once and signs out other devices', async () => {
      const { email, token } = await register();
      const code = await requestCode(email);
      const res = await confirm(email, code).expect(200);
      await api('get', '/auth/me', res.body.data.token).expect(200);
      await api('get', '/auth/me', token).expect(401);
      await api('post', '/auth/login').send({ email, password: PASSWORD }).expect(401);
      await api('post', '/auth/login').send({ email, password: 'brand new pass' }).expect(200);
      await confirm(email, code).expect(400);
    });

    it('locks the code after five wrong guesses', async () => {
      const { email } = await register();
      const code = await requestCode(email);
      const wrong = code === '00000000' ? '11111111' : '00000000';
      const guesses = await Promise.all(Array.from({ length: 5 }, () => confirm(email, wrong)));
      expect(guesses.map((r) => r.status)).toEqual(Array(5).fill(400));
      await confirm(email, code).expect(400);
    });

    it('does not reveal unknown emails or resend within a minute', async () => {
      await api('post', '/auth/password-reset/request').send({ email: uniqueEmail() }).expect(204);
      const { email } = await register();
      await requestCode(email);
      await api('post', '/auth/password-reset/request').send({ email }).expect(204);
      await new Promise((r) => setTimeout(r, 300));
      expect(sendMail).toHaveBeenCalledTimes(1);
    });
  });

  it('deletes the account with all its data and files', async () => {
    const { token, id, email } = await register();
    await api('post', '/opportunities', token).send(opportunity()).expect(201);
    await api('post', '/imports/file', token)
      .attach('file', Buffer.from('x'), { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    expect(existsSync(join(uploadDir, id))).toBe(true);

    await api('post', '/auth/delete-account', token).send({ password: 'wrong' }).expect(401);
    await api('post', '/auth/delete-account', token).send({ password: PASSWORD }).expect(204);

    expect(await prisma.opportunity.count({ where: { userId: id } })).toBe(0);
    expect(await prisma.import.count({ where: { userId: id } })).toBe(0);
    const files = readdirSync(join(uploadDir, id), { recursive: true, withFileTypes: true });
    expect(files.filter((f) => f.isFile())).toHaveLength(0);
    await api('get', '/auth/me', token).expect(401);
    await api('post', '/auth/login').send({ email, password: PASSWORD }).expect(401);
  });

  it('accepts long pasted text', async () => {
    const { token } = await register();
    await api('post', '/imports/text', token).send({ text: 'é'.repeat(100_000) }).expect(201);
  });

  describe.each([
    ['google', 'accounts.google.com'],
    ['linkedin', 'www.linkedin.com'],
  ])('%s sign-in', (provider, host) => {
    const begin = async () => {
      const verifier = randomBytes(32).toString('base64url');
      const res = await api('get', `/auth/${provider}/start?challenge=${sha256(verifier)}`).expect(302);
      const url = new URL(res.headers.location);
      expect(url.host).toBe(host);
      expect(url.searchParams.get('redirect_uri')).toBe(
        `https://api.example.test/api/v1/auth/${provider}/callback`,
      );
      return { verifier, state: url.searchParams.get('state')! };
    };
    const callback = async (state: string) =>
      new URL((await api('get', `/auth/${provider}/callback?code=abc&state=${state}`).expect(302)).headers.location);

    it('creates an account once, then reuses it', async () => {
      socialProfile = { sub: randomUUID(), name: 'Sam Lee', email: uniqueEmail(), email_verified: true };
      const signIn = async () => {
        const { verifier, state } = await begin();
        const code = (await callback(state)).searchParams.get('code');
        const res = await api('post', '/auth/social/exchange').send({ code, verifier }).expect(200);
        return res.body.data;
      };
      const first = await signIn();
      userIds.push(first.user.id);
      expect(first.user).toMatchObject({ displayName: 'Sam Lee', email: socialProfile.email });
      expect((await signIn()).user.id).toBe(first.user.id);
      await api('get', '/auth/me', first.token).expect(200);
    });

    it('rejects a wrong verifier, a reused code, and a reused or forged state', async () => {
      socialProfile = { sub: randomUUID() };
      const { verifier, state } = await begin();
      const code = (await callback(state)).searchParams.get('code');
      const stolen = randomBytes(32).toString('base64url');
      await api('post', '/auth/social/exchange').send({ code, verifier: stolen }).expect(401);
      expect((await callback(state)).searchParams.get('error')).toBe('expired');

      const ok = await api('post', '/auth/social/exchange').send({ code, verifier }).expect(200);
      userIds.push(ok.body.data.user.id);
      await api('post', '/auth/social/exchange').send({ code, verifier }).expect(401);
      expect((await callback('forged')).searchParams.get('error')).toBe('expired');
    });

    it('does not take over an email account with the same address', async () => {
      const { email } = await register();
      socialProfile = { sub: randomUUID(), email, email_verified: true };
      const { state } = await begin();
      expect((await callback(state)).searchParams.get('error')).toBe('email_in_use');
    });
  });

  it('keeps each sign-in with the provider it started with', async () => {
    expect((await api('get', '/auth/providers').expect(200)).body.data).toMatchObject({ google: true, linkedin: true });
    await api('get', `/auth/facebook/start?challenge=${sha256('x')}`).expect(400);

    const res = await api('get', `/auth/google/start?challenge=${sha256('x')}`).expect(302);
    const state = new URL(res.headers.location).searchParams.get('state');
    const back = await api('get', `/auth/linkedin/callback?code=abc&state=${state}`).expect(302);
    expect(back.headers.location).toBe('applyalert://auth?error=expired');
  });

  describe('opportunities', () => {
    it('creates, edits and changes status, keeping the client ID', async () => {
      const { token } = await register();
      const id = randomUUID();
      const created = await api('post', '/opportunities', token).send(opportunity({ id })).expect(201);
      expect(created.body.data.id).toBe(id);
      // A retry after a lost response must not duplicate
      await api('post', '/opportunities', token).send(opportunity({ id })).expect(201);
      expect((await api('get', '/opportunities', token).expect(200)).body.data.items).toHaveLength(1);

      const edited = await api('patch', `/opportunities/${id}`, token).send({ title: 'New' }).expect(200);
      expect(edited.body.data.title).toBe('New');
      const applied = await api('patch', `/opportunities/${id}/status`, token)
        .send({ status: 'APPLIED' })
        .expect(200);
      expect(applied.body.data.status).toBe('APPLIED');
      await api('patch', `/opportunities/${id}`, token).send({ title: '' }).expect(400);
    });

    it("hides one user's data from another", async () => {
      const [a, b] = [await register(), await register()];
      const id = randomUUID();
      await api('post', '/opportunities', a.token).send(opportunity({ id })).expect(201);
      await api('get', `/opportunities/${id}`, b.token).expect(404);
      await api('patch', `/opportunities/${id}`, b.token).send({ title: 'x' }).expect(404);
      await api('delete', `/opportunities/${id}`, b.token).expect(404);
      await api('post', '/opportunities', b.token).send(opportunity({ id })).expect(409);
    });
  });

  describe('AI import', () => {
    const waitForExtraction = async (id: string, token: string) => {
      for (let i = 0; i < 50; i++) {
        const { data } = (await api('get', `/extractions/${id}`, token).expect(200)).body;
        if (data.status !== 'PENDING' && data.status !== 'PROCESSING') return data;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('Extraction did not finish');
    };

    it('goes from pasted text to a saved opportunity', async () => {
      const [owner, other] = [await register(), await register()];
      const text = 'Rhodes Scholarship. Apply by January 10, 2030.';
      const imp = await api('post', '/imports/text', owner.token).send({ text }).expect(201);
      const importId = imp.body.data.id;

      await api('post', `/imports/${importId}/extract`, other.token).expect(404);
      const started = await api('post', `/imports/${importId}/extract`, owner.token).expect(202);
      const extraction = await waitForExtraction(started.body.data.id, owner.token);
      expect(extraction).toMatchObject({ status: 'READY_FOR_REVIEW', result: { title: 'Rhodes' }, warnings: [], confidenceLevel: 'HIGH' });
      expect(aiRequests[0]).toMatchObject({ model: 'gemini-3.8-flash', response_format: { type: 'json_schema' } });
      expect(JSON.stringify(aiRequests[0].messages)).toContain(text);

      await api('get', `/extractions/${extraction.id}`, other.token).expect(404);
      const dto = {
        title: 'Rhodes', organization: null, opportunityType: 'SCHOLARSHIP', summary: null, location: null,
        funding: null, applicationUrl: null, deadline,
      };
      await api('post', `/extractions/${extraction.id}/confirm`, other.token).send(dto).expect(404);
      await api('post', `/extractions/${extraction.id}/confirm`, owner.token).send({}).expect(400);
      const saved = await api('post', `/extractions/${extraction.id}/confirm`, owner.token).send(dto).expect(201);
      expect(saved.body.data.opportunity).toMatchObject({ title: 'Rhodes', source: { rawText: text } });
      // A double tap must not save it twice
      await api('post', `/extractions/${extraction.id}/confirm`, owner.token).send(dto).expect(400);
    });

    it('uses the second model when the first is overloaded', async () => {
      overloadedModel = 'gemini-3.8-flash';
      const { token } = await register();
      const imp = await api('post', '/imports/text', token).send({ text: 'Apply by January 10, 2030.' }).expect(201);
      const started = await api('post', `/imports/${imp.body.data.id}/extract`, token).expect(202);
      expect((await waitForExtraction(started.body.data.id, token)).status).toBe('READY_FOR_REVIEW');
      expect(aiRequests.map((r) => r.model)).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    });

    it('enforces the daily AI limit and restarts interrupted work', async () => {
      const { token } = await register();
      const extract = async () => {
        const imp = await api('post', '/imports/text', token).send({ text: 'Apply by January 10, 2030.' }).expect(201);
        return api('post', `/imports/${imp.body.data.id}/extract`, token);
      };
      const first = (await extract()).body.data.id;
      await waitForExtraction(first, token);
      const { importId } = await prisma.extraction.update({
        where: { id: first },
        data: { status: 'PROCESSING', processingStartedAt: new Date(0) },
      });
      await api('post', `/imports/${importId}/extract`, token).expect(202);
      expect((await waitForExtraction(first, token)).status).toBe('READY_FOR_REVIEW');

      expect((await extract()).status).toBe(202);
      const third = await extract();
      expect(third.status).toBe(429);
      expect(third.body.error.code).toBe('AI_LIMIT_REACHED');
    });

    it('sends uploaded images to the AI', async () => {
      const { token } = await register();
      const image = Buffer.from('fake image bytes');
      const imp = await api('post', '/imports/file', token)
        .attach('file', image, { filename: 'poster.png', contentType: 'image/png' })
        .expect(201);
      const started = await api('post', `/imports/${imp.body.data.id}/extract`, token).expect(202);
      expect((await waitForExtraction(started.body.data.id, token)).status).toBe('READY_FOR_REVIEW');
      expect(JSON.stringify(aiRequests[0].messages)).toContain(
        `data:image/png;base64,${image.toString('base64')}`,
      );
    });
  });
});
