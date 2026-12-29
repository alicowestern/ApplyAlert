import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

const SCRIPT_TIMEOUT_MS = 30_000;

/** Sends email through an SMTP provider (SMTP_URL) or a Gmail account (MAIL_SCRIPT_URL). */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter | null;
  private readonly scriptUrl: string | undefined;
  private readonly logOnly: boolean;

  constructor(private readonly config: ConfigService) {
    const url = config.get<string>('SMTP_URL');
    this.transport = url ? createTransport(url) : null;
    this.scriptUrl = config.get<string>('MAIL_SCRIPT_URL') || undefined;
    this.logOnly = !url && !this.scriptUrl && config.get('NODE_ENV') === 'development';
  }

  /** In development without email settings, emails are printed to the log instead. */
  isAvailable(): boolean {
    return !!this.transport || !!this.scriptUrl || this.logOnly;
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    if (this.transport) {
      await this.transport.sendMail({ from: this.config.getOrThrow<string>('MAIL_FROM'), to, subject, text });
    } else if (this.scriptUrl) {
      await this.sendWithScript(this.scriptUrl, { to, subject, text });
    } else if (this.logOnly) {
      this.logger.log(`Email to ${to}: ${subject}\n${text}`);
    } else {
      throw new Error('Email is not configured');
    }
  }

  /** The other end is deploy/google-mail/Code.gs. It answers 200 even when sending fails. */
  private async sendWithScript(url: string, mail: { to: string; subject: string; text: string }): Promise<void> {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: this.config.getOrThrow<string>('MAIL_SCRIPT_KEY'), ...mail }),
      signal: AbortSignal.timeout(SCRIPT_TIMEOUT_MS),
    });
    // A wrong deployment setting returns a Google web page instead of JSON
    const result = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!result?.ok) throw new Error(`Mail script: ${result?.error ?? `unexpected answer (${response.status})`}`);
  }
}
