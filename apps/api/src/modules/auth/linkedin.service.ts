import { ConflictException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { User } from '@prisma/client';
import type { AuthSession, LinkedInExchangeDto } from '@applyalert/contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService, createSecret, sha256 } from './auth.service';

const LOGIN_LIFETIME_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const APP_REDIRECT = 'applyalert://auth';

interface LinkedInProfile {
  sub: string;
  name?: string;
  email?: string;
  email_verified?: boolean | string;
}

/**
 * LinkedIn sign-in (OpenID Connect, authorization-code flow).
 *
 * The app opens `start` in a browser; LinkedIn returns to `callback`, which
 * redirects to the app with a one-time code. Other apps could register the same
 * URL scheme, so the code only works together with the verifier whose hash
 * (challenge) the app supplied at the start.
 */
@Injectable()
export class LinkedInService {
  private readonly logger = new Logger(LinkedInService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  isConfigured(): boolean {
    return !!this.settings();
  }

  async start(challenge: string): Promise<string> {
    const settings = this.requireSettings();
    const state = createSecret();

    await this.prisma.linkedInLogin.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await this.prisma.linkedInLogin.create({
      data: { stateHash: sha256(state), challenge, expiresAt: new Date(Date.now() + LOGIN_LIFETIME_MS) },
    });

    const url = new URL('https://www.linkedin.com/oauth/v2/authorization');
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: settings.clientId,
      redirect_uri: settings.redirectUri,
      scope: 'openid profile email',
      state,
    }).toString();
    return url.toString();
  }

  /** Always returns an app URL: the browser has nothing useful to show the user. */
  async callback(query: { code?: unknown; state?: unknown }): Promise<string> {
    const login =
      typeof query.state === 'string'
        ? await this.prisma.linkedInLogin.findUnique({ where: { stateHash: sha256(query.state) } })
        : null;
    if (!login || login.codeHash || login.expiresAt <= new Date()) return `${APP_REDIRECT}?error=expired`;
    if (typeof query.code !== 'string') return `${APP_REDIRECT}?error=cancelled`;

    try {
      const user = await this.findOrCreateUser(await this.fetchProfile(query.code));
      const code = createSecret();
      // The codeHash condition makes each state single-use, even for parallel requests
      const { count } = await this.prisma.linkedInLogin.updateMany({
        where: { id: login.id, codeHash: null },
        data: { codeHash: sha256(code), userId: user.id },
      });
      return count === 1 ? `${APP_REDIRECT}?code=${code}` : `${APP_REDIRECT}?error=expired`;
    } catch (err) {
      if (err instanceof ConflictException) return `${APP_REDIRECT}?error=email_in_use`;
      this.logger.error(`LinkedIn sign-in failed: ${(err as Error).message}`);
      return `${APP_REDIRECT}?error=failed`;
    }
  }

  async exchange({ code, verifier }: LinkedInExchangeDto): Promise<AuthSession> {
    const match = { codeHash: sha256(code), challenge: sha256(verifier), expiresAt: { gt: new Date() } };
    const login = await this.prisma.linkedInLogin.findFirst({ where: match });
    const { count } = login
      ? await this.prisma.linkedInLogin.deleteMany({ where: { id: login.id } })
      : { count: 0 };
    if (!login?.userId || count !== 1) {
      throw new UnauthorizedException({
        code: 'LINKEDIN_LOGIN_EXPIRED',
        message: 'LinkedIn sign-in expired. Please try again.',
      });
    }
    return this.authService.createSession(
      await this.prisma.user.findUniqueOrThrow({ where: { id: login.userId } }),
    );
  }

  private async findOrCreateUser(profile: LinkedInProfile): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: { linkedInId: profile.sub } });
    if (existing) return existing;

    const verified = profile.email_verified === true || profile.email_verified === 'true';
    const email = verified && profile.email ? profile.email.trim().toLowerCase() : null;

    // Never merge into an existing account by email. We don't verify emails at
    // registration, so someone else may have registered this address first.
    if (email && (await this.prisma.user.findUnique({ where: { email } }))) {
      throw new ConflictException('Email already in use');
    }
    return this.prisma.user.create({
      data: { linkedInId: profile.sub, email, displayName: profile.name ?? null },
    });
  }

  private async fetchProfile(code: string): Promise<LinkedInProfile> {
    const settings = this.requireSettings();
    const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        redirect_uri: settings.redirectUri,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!tokenResponse.ok) throw new Error(`token endpoint returned ${tokenResponse.status}`);
    const { access_token: accessToken } = (await tokenResponse.json()) as { access_token: string };

    const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!profileResponse.ok) throw new Error(`userinfo endpoint returned ${profileResponse.status}`);
    const profile = (await profileResponse.json()) as LinkedInProfile;
    if (!profile.sub) throw new Error('userinfo response has no subject');
    return profile;
  }

  private settings() {
    const clientId = this.config.get<string>('LINKEDIN_CLIENT_ID');
    const clientSecret = this.config.get<string>('LINKEDIN_CLIENT_SECRET');
    const publicUrl = this.config.get<string>('PUBLIC_API_URL');
    if (!clientId || !clientSecret || !publicUrl) return null;
    return {
      clientId,
      clientSecret,
      redirectUri: `${publicUrl.replace(/\/+$/, '')}/api/v1/auth/linkedin/callback`,
    };
  }

  private requireSettings() {
    const settings = this.settings();
    if (!settings) throw new NotFoundException('LinkedIn sign-in is not available');
    return settings;
  }
}
