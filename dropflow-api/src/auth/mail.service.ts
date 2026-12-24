import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Delivery boundary for transactional email.
 *
 * When a Brevo API key is configured, verification and password-reset
 * emails are sent through Brevo's transactional HTTP API. Without a key
 * (local development), links are written to the application log so the
 * flow can be exercised locally. Production requires the provider
 * variables at bootstrap (see `env.validation.ts`), so production never
 * silently pretends email is configured.
 *
 * A verification or reset token must never reach the logs in production,
 * because log readers would then be able to take over accounts. Delivery
 * failures are logged in sanitized form (status / error kind only) and
 * never thrown into authentication flows: registration must not fail
 * after account creation, and forgot-password must not reveal whether
 * an account exists.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('MailService');

  private static readonly BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
  private static readonly TIMEOUT_MS = 10_000;

  constructor(private readonly config: ConfigService) {}

  private get frontendUrl(): string {
    return this.config.getOrThrow<string>('FRONTEND_URL');
  }

  private get isProduction(): boolean {
    return this.config.get<string>('NODE_ENV') === 'production';
  }

  private get apiKey(): string | undefined {
    return this.config.get<string>('BREVO_API_KEY') || undefined;
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const link = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
    if (this.apiKey) {
      await this.deliver({
        kind: 'verification',
        email,
        subject: 'Verify your Dropflow email',
        intro:
          'Confirm the email address on your Dropflow account. This link expires in 24 hours and can be used once.',
        link,
      });
      return;
    }
    this.logUndeliveredOrDevLink('verification', email, link);
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const link = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    if (this.apiKey) {
      await this.deliver({
        kind: 'reset',
        email,
        subject: 'Reset your Dropflow password',
        intro:
          'Choose a new password for your Dropflow account. This link expires in one hour and can be used once. If you did not request it, ignore this email.',
        link,
      });
      return;
    }
    this.logUndeliveredOrDevLink('reset', email, link);
  }

  private logUndeliveredOrDevLink(
    kind: 'verification' | 'reset',
    email: string,
    link: string,
  ): void {
    if (this.isProduction) {
      this.logger.error(
        `Email provider not configured — ${kind} email NOT delivered (token withheld from logs)`,
      );
      return;
    }
    if (this.config.get<string>('NODE_ENV') !== 'development') return;
    this.logger.warn(
      kind === 'verification'
        ? `[DEV] Verification link for ${email}: ${link}`
        : `[DEV] Password reset link for ${email}: ${link}`,
    );
  }

  private async deliver(input: {
    kind: 'verification' | 'reset';
    email: string;
    subject: string;
    intro: string;
    link: string;
  }): Promise<void> {
    const fromAddress = this.config.get<string>('EMAIL_FROM_ADDRESS');
    const fromName = this.config.get<string>('EMAIL_FROM_NAME') ?? 'Dropflow';
    if (!fromAddress) {
      this.logger.error(
        `Email sender not configured — ${input.kind} email NOT delivered`,
      );
      return;
    }

    try {
      const response = await fetch(MailService.BREVO_ENDPOINT, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': this.apiKey as string,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromAddress },
          to: [{ email: input.email }],
          subject: input.subject,
          htmlContent: this.htmlBody(input.intro, input.link),
          textContent: `${input.intro}\n\n${input.link}\n`,
        }),
        signal: AbortSignal.timeout(MailService.TIMEOUT_MS),
      });

      if (!response.ok) {
        this.logger.error(
          `Brevo ${input.kind} email delivery failed with HTTP ${response.status}`,
        );
        return;
      }

      const body: unknown = await response.json().catch(() => null);
      const messageId =
        body !== null && typeof body === 'object' && 'messageId' in body
          ? (body as { messageId?: unknown }).messageId
          : undefined;
      if (typeof messageId !== 'string' || messageId.length === 0) {
        this.logger.error(
          `Brevo ${input.kind} email delivery returned an unexpected response`,
        );
        return;
      }
      this.logger.log(`Brevo ${input.kind} email accepted`);
    } catch (error) {
      const name = error instanceof Error ? error.name : 'UnknownError';
      const failure =
        name === 'TimeoutError' || name === 'AbortError' ? 'timed out' : 'failed';
      this.logger.error(
        `Brevo ${input.kind} email delivery ${failure} (${name})`,
      );
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private htmlBody(intro: string, link: string): string {
    const safeLink = this.escapeHtml(link);
    return [
      '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;color:#111827">',
      '<p><strong>Dropflow</strong></p>',
      `<p>${this.escapeHtml(intro)}</p>`,
      `<p><a href="${safeLink}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px">Continue</a></p>`,
      `<p style="color:#6b7280;font-size:13px">Or open this link: ${safeLink}</p>`,
      '</div>',
    ].join('');
  }
}
