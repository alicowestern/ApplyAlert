import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, type User } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import type { AuthSession, AuthUser, EmailCredentialsDto } from '@applyalert/contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, verifyPassword } from './password';

const SESSION_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000;

export const createSecret = () => randomBytes(32).toString('base64url');
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register({ email, password }: EmailCredentialsDto): Promise<AuthSession> {
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.prisma.user.create({ data: { email, passwordHash } });
      return await this.createSession(user);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({
          code: 'EMAIL_IN_USE',
          message: 'An account with this email already exists. Try signing in.',
        });
      }
      throw err;
    }
  }

  async login({ email, password }: EmailCredentialsDto): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const valid = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !valid) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password' });
    }
    return this.createSession(user);
  }

  async createSession(user: User): Promise<AuthSession> {
    const token = createSecret();
    await this.prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });
    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
      },
    });
    return { token, user: toAuthUser(user) };
  }

  /** Returns the user ID for a live session, extending it once it is half used. */
  async validateToken(token: string): Promise<string | null> {
    const session = await this.prisma.session.findUnique({ where: { tokenHash: sha256(token) } });
    const now = Date.now();
    if (!session || session.expiresAt.getTime() <= now) return null;

    if (session.expiresAt.getTime() - now < SESSION_LIFETIME_MS / 2) {
      // updateMany: a concurrent logout must not turn into an error
      await this.prisma.session.updateMany({
        where: { id: session.id },
        data: { expiresAt: new Date(now + SESSION_LIFETIME_MS) },
      });
    }
    return session.userId;
  }

  async logout(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }

  async getUser(id: string): Promise<AuthUser> {
    return toAuthUser(await this.prisma.user.findUniqueOrThrow({ where: { id } }));
  }
}

function toAuthUser(user: User): AuthUser {
  return { id: user.id, email: user.email, displayName: user.displayName, hasPassword: !!user.passwordHash };
}
