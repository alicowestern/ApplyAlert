import { ConflictException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { User } from '@prisma/client';
import type { AuthSession, SocialExchangeDto, SocialProvider } from '@applyalert/contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService, createSecret, sha256 } from './auth.service';

const LOGIN_LIFETIME_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const APP_REDIRECT = 'applyalert://auth';

const PROVIDERS = {
  google: {
    name: 'Google',
    clientId: 'GOOGLE_CLIENT_ID',
    clientSecret: 'GOOGLE_CLIENT_SECRET',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    profileUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    extraParams: { prompt: 'select_account' }, // Lets people with several accounts choose
  },
  linkedin: {
    name: 'LinkedIn',
    clientId: 'LINKEDIN_CLIENT_ID',
    clientSecret: 'LINKEDIN_CLIENT_SECRET',
    authorizeUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    profileUrl: 'https://api.linkedin.com/v2/userinfo',
    extraParams: {},
  },
} as const;

interface SocialProfile {
  sub: string;
  name?: string;
  email?: string;
  email_verified?: boolean | string;
}

/**
 * Google and LinkedIn sign-in (OpenID Connect, authorization-code flow).
 *
 * The app opens `start` in a browser; the provider returns to `callback`, which
 * redirects to the app with a one-time code. Other apps could register the same
 * URL scheme, so the code only works together with the verifier whose hash
 * (challenge) the app supplied at the start.
 */
@Injectable()
export class SocialLoginService {
  private readonly logger = new Logger(SocialLoginService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  isConfigured(provider: SocialProvider): boolean {
    return !!this.settings(provider);
  }

  async start(provider: SocialProvider, challenge: string): Promise<string> {
    const settings = this.requireSettings(provider);
    const state = createSecret();

    await this.prisma.socialLogin.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await this.prisma.socialLogin.create({
      data: { provider, stateHash: sha256(state), challenge, expiresAt: new Date(Date.now() + LOGIN_LIFETIME_MS) },
    });

    const url = new URL(PROVIDERS[provider].authorizeUrl);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: settings.clientId,
      redirect_uri: settings.redirectUri,
      scope: 'openid profile email',
      state,
      ...PROVIDERS[provider].extraParams,
    }).toString();
    return url.toString();
  }

  /** Always returns an app URL: the browser has nothing useful to show the user. */
  async callback(provider: SocialProvider, query: { code?: unknown; state?: unknown }): Promise<string> {
    const login =
      typeof query.state === 'string'
        ? await this.prisma.socialLogin.findUnique({ where: { stateHash: sha256(query.state) } })
        : null;
    if (!login || login.provider !== provider || login.codeHash || login.expiresAt <= new Date()) {
      return `${APP_REDIRECT}?error=expired`;
    }
    if (typeof query.code !== 'string') return `${APP_REDIRECT}?error=cancelled`;

    try {
      const user = await this.findOrCreateUser(provider, await this.fetchProfile(provider, query.code));
      const code = createSecret();
      // The codeHash condition makes each state single-use, even for parallel requests
      const { count } = await this.prisma.socialLogin.updateMany({
        where: { id: login.id, codeHash: null },
        data: { codeHash: sha256(code), userId: user.id },
      });
      return count === 1 ? `${APP_REDIRECT}?code=${code}` : `${APP_REDIRECT}?error=expired`;
    } catch (err) {
      if (err instanceof ConflictException) return `${APP_REDIRECT}?error=email_in_use`;
      this.logger.error(`${PROVIDERS[provider].name} sign-in failed: ${(err as Error).message}`);
      return `${APP_REDIRECT}?error=failed`;
    }
  }

  async exchange({ code, verifier }: SocialExchangeDto): Promise<AuthSession> {
    const match = { codeHash: sha256(code), challenge: sha256(verifier), expiresAt: { gt: new Date() } };
    const login = await this.prisma.socialLogin.findFirst({ where: match });
    const { count } = login
      ? await this.prisma.socialLogin.deleteMany({ where: { id: login.id } })
      : { count: 0 };
    if (!login?.userId || count !== 1) {
      throw new UnauthorizedException({
        code: 'SOCIAL_LOGIN_EXPIRED',
        message: 'Sign-in expired. Please try again.',
      });
    }
    return this.authService.createSession(
      await this.prisma.user.findUniqueOrThrow({ where: { id: login.userId } }),
    );
  }

  private async findOrCreateUser(provider: SocialProvider, profile: SocialProfile): Promise<User> {
    const identity = provider === 'google' ? { googleId: profile.sub } : { linkedInId: profile.sub };
    const existing = await this.prisma.user.findUnique({ where: identity });
    if (existing) return existing;

    const verified = profile.email_verified === true || profile.email_verified === 'true';
    const email = verified && profile.email ? profile.email.trim().toLowerCase() : null;

    // Never merge into an existing account by email. We don't verify emails at
    // registration, so someone else may have registered this address first.
    if (email && (await this.prisma.user.findUnique({ where: { email } }))) {
      throw new ConflictException('Email already in use');
    }
    return this.prisma.user.create({
      data: { ...identity, email, displayName: profile.name ?? null },
    });
  }

  private async fetchProfile(provider: SocialProvider, code: string): Promise<SocialProfile> {
    const settings = this.requireSettings(provider);
    const tokenResponse = await fetch(PROVIDERS[provider].tokenUrl, {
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

    const profileResponse = await fetch(PROVIDERS[provider].profileUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!profileResponse.ok) throw new Error(`userinfo endpoint returned ${profileResponse.status}`);
    const profile = (await profileResponse.json()) as SocialProfile;
    if (!profile.sub) throw new Error('userinfo response has no subject');
    return profile;
  }

  private settings(provider: SocialProvider) {
    const clientId = this.config.get<string>(PROVIDERS[provider].clientId);
    const clientSecret = this.config.get<string>(PROVIDERS[provider].clientSecret);
    const publicUrl = this.config.get<string>('PUBLIC_API_URL');
    if (!clientId || !clientSecret || !publicUrl) return null;
    return {
      clientId,
      clientSecret,
      redirectUri: `${publicUrl.replace(/\/+$/, '')}/api/v1/auth/${provider}/callback`,
    };
  }

  private requireSettings(provider: SocialProvider) {
    const settings = this.settings(provider);
    if (!settings) throw new NotFoundException(`${PROVIDERS[provider].name} sign-in is not available`);
    return settings;
  }
}
