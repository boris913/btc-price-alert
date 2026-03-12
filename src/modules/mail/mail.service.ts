import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MailAlertPayload } from './interfaces/mail-alert.interface';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly logOnly: boolean;
  private readonly recipient: string;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    this.logOnly = this.configService.get<boolean>('mail.logOnly', true);
    this.recipient = this.configService.get<string>('mail.recipient');
    this.from = this.configService.get<string>('mail.from');
  }

  async sendPriceAlert(payload: MailAlertPayload): Promise<void> {
    const subject = this.buildSubject(payload);
    const body = this.buildBody(payload);

    if (this.logOnly) {
      this.logEmail(subject, body);
      return;
    }

    await this.sendViaSMTP(subject, body);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private buildSubject(payload: MailAlertPayload): string {
    const direction = payload.changePercent >= 0 ? '🔺' : '🔻';
    const sign = payload.changePercent >= 0 ? '+' : '';

    if (payload.alertType === 'PRICE_LEVEL_CROSS') {
      const crossDirection =
        payload.currentPrice >= payload.priceLevel ? 'above' : 'below';
      return `Bitcoin Price Alert — BTC crossed $${payload.priceLevel?.toLocaleString()} (now ${crossDirection})`;
    }

    return `Bitcoin Price Alert — ${direction} BTC moved ${sign}${payload.changePercent.toFixed(2)}% in ${payload.windowMinutes}min`;
  }

  private buildBody(payload: MailAlertPayload): string {
    const sign = payload.changePercent >= 0 ? '+' : '';
    const formattedTime = payload.triggeredAt
      .toISOString()
      .replace('T', ' ')
      .substring(0, 16)
      .concat(' UTC');

    if (payload.alertType === 'PRICE_LEVEL_CROSS') {
      return [
        'Bitcoin price crossed a configured alert level.',
        '',
        `Alert Level:     $${payload.priceLevel?.toLocaleString()}`,
        `Current Price:   $${payload.currentPrice.toLocaleString()}`,
        `Previous Price:  $${payload.previousPrice.toLocaleString()}`,
        `Change:          ${sign}${payload.changePercent.toFixed(2)}%`,
        '',
        `Time: ${formattedTime}`,
      ].join('\n');
    }

    return [
      'Bitcoin price moved significantly.',
      '',
      `Current Price:   $${payload.currentPrice.toLocaleString()}`,
      `Previous Price:  $${payload.previousPrice.toLocaleString()}`,
      `Change:          ${sign}${payload.changePercent.toFixed(2)}%`,
      `Window:          ${payload.windowMinutes} minutes`,
      '',
      `Time: ${formattedTime}`,
    ].join('\n');
  }

  private logEmail(subject: string, body: string): void {
    const separator = '─'.repeat(60);
    this.logger.log(
      [
        '',
        separator,
        '📧  EMAIL ALERT (log-only mode)',
        separator,
        `  To:      ${this.recipient}`,
        `  From:    ${this.from}`,
        `  Subject: ${subject}`,
        separator,
        body
          .split('\n')
          .map((line) => `  ${line}`)
          .join('\n'),
        separator,
        '',
      ].join('\n'),
    );
  }

  /**
   * Production SMTP transport using Nodemailer.
   * Install nodemailer: npm install nodemailer @types/nodemailer
   * Then uncomment and adapt the code below.
   */
  private async sendViaSMTP(subject: string, body: string): Promise<void> {
    this.logger.warn(
      'SMTP transport is not yet wired up. ' +
        'Install nodemailer and configure SMTP credentials in .env, ' +
        'then implement this method.',
    );

    /*
     * Example Nodemailer integration:
     *
     * const nodemailer = await import('nodemailer');
     * const transporter = nodemailer.createTransport({
     *   host: this.configService.get('mail.smtp.host'),
     *   port: this.configService.get('mail.smtp.port'),
     *   secure: this.configService.get('mail.smtp.secure'),
     *   auth: {
     *     user: this.configService.get('mail.smtp.user'),
     *     pass: this.configService.get('mail.smtp.pass'),
     *   },
     * });
     *
     * await transporter.sendMail({
     *   from: this.from,
     *   to: this.recipient,
     *   subject,
     *   text: body,
     * });
     *
     * this.logger.log(`Alert email sent to ${this.recipient}: "${subject}"`);
     */
  }
}
