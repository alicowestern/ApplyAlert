import { BadRequestException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { randomInt } from 'crypto';
import type { AuthSession, PasswordResetConfirmDto } from '@applyalert/contracts';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';
import { OBJECT_STORAGE, type ObjectStorage } from '../../storage/object-storage.interface';
import { AuthService, sha256 } from './auth.service';
import { hashPassword, verifyPassword } from './password';

const CODE_LIFETIME_MS = 15 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

/** Password reset and account deletion. */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly authService: AuthService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /** The caller must not reveal whether this found an account, by result or by timing. */
  async sendResetCode(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, include: { passwordReset: true } });
    if (!user) return;
    if (user.passwordReset && Date.now() - user.passwordReset.createdAt.getTime() < RESEND_DELAY_MS) return;

    const code = String(randomInt(100_000_000)).padStart(8, '0');
    const data = {
      codeHash: sha256(code),
      attempts: 0,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
    };
    await this.prisma.passwordReset.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    });
    await this.mail.send(
      email,
      'Your ApplyAlert password reset code',
      `Your code is ${code}. It expires in 15 minutes.\n\nIf you did not ask to reset your password, you can ignore this email.`,
    );
  }

  async resetPassword({ email, code, password }: PasswordResetConfirmDto): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const codeHash = sha256(code);
    const usable = { userId: user?.id ?? '', expiresAt: { gt: new Date() } };

    // Count the attempt before checking it, so parallel guesses can't exceed the limit
    const { count: allowed } = await this.prisma.passwordReset.updateMany({
      where: { ...usable, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    // Deleting makes the code single-use
    const { count: matched } = allowed
      ? await this.prisma.passwordReset.deleteMany({ where: { ...usable, codeHash } })
      : { count: 0 };
    if (!user || !matched) {
      throw new BadRequestException({
        code: 'INVALID_RESET_CODE',
        message: 'This code is wrong or has expired. Request a new one.',
      });
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password) },
    });
    await this.prisma.session.deleteMany({ where: { userId: user.id } });
    return this.authService.createSession(updated);
  }

  async deleteAccount(userId: string, password: string | undefined): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.passwordHash && !(await verifyPassword(password ?? '', user.passwordHash))) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Incorrect password' });
    }

    const files = await this.prisma.import.findMany({
      where: { userId, storageKey: { not: null } },
      select: { storageKey: true },
    });
    await this.prisma.user.delete({ where: { id: userId } }); // Cascades to everything the user owns
    for (const { storageKey } of files) {
      await this.storage
        .deleteObject(storageKey!)
        .catch((err: Error) => this.logger.error(`Could not delete ${storageKey}: ${err.message}`));
    }
  }
}
