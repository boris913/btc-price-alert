import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import type { MailAlertPayload } from './interfaces/mail-alert.interface';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private readonly logOnly: boolean;
  private readonly recipient: string;
  private readonly from: string;
  private readonly apiKey: string;
  private readonly domain: string;
  private readonly region: string;

  /** Axios instance pointed at Mailgun's messages endpoint */
  private readonly http: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    this.logOnly = this.configService.get<boolean>('mail.logOnly');
    this.recipient = this.configService.get<string>('mail.recipient');
    this.from = this.configService.get<string>('mail.from');
    this.apiKey = this.configService.get<string>('mail.mailgun.apiKey');
    this.domain = this.configService.get<string>('mail.mailgun.domain');
    this.region = this.configService.get<string>('mail.mailgun.region') ?? 'us';

    const baseURL =
      this.region === 'eu'
        ? 'https://api.eu.mailgun.net'
        : 'https://api.mailgun.net';

    this.http = axios.create({
      baseURL,
      timeout: 10_000,
      auth: {
        username: 'api',
        password: this.apiKey ?? '',
      },
    });
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  /**
   * Send (or log) a price-alert email.
   */
  async sendPriceAlert(payload: MailAlertPayload): Promise<void> {
    const subject = this.buildSubject(payload);
    const text = this.buildTextBody(payload);

    if (this.logOnly) {
      this.logger.log(
        `[Mail – LOG ONLY]\nTo: ${this.recipient}\nSubject: ${subject}\n\n${text}`,
      );
      return;
    }

    await this.sendViaMailgun(subject, text);
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Build the email subject line.
   *
   * Example:
   *   Bitcoin Price Alert — 🔺 BTC moved +3.20% in 5min
   */
  private buildSubject(payload: MailAlertPayload): string {
    if (payload.alertType === 'PRICE_LEVEL_CROSS') {
      const direction = payload.changePercent >= 0 ? '🔺' : '🔻';
      const sign = payload.changePercent >= 0 ? '+' : '';
      return (
        `Bitcoin Price Alert — ${direction} BTC crossed $${payload.priceLevel?.toLocaleString()} ` +
        `(${sign}${payload.changePercent.toFixed(2)}%)`
      );
    }

    const direction = payload.changePercent >= 0 ? '🔺' : '🔻';
    const sign = payload.changePercent >= 0 ? '+' : '';
    const window =
      payload.windowMinutes >= 60
        ? `${payload.windowMinutes / 60}h`
        : `${payload.windowMinutes}min`;

    return (
      `Bitcoin Price Alert — ${direction} BTC moved ` +
      `${sign}${payload.changePercent.toFixed(2)}% in ${window}`
    );
  }

  /**
   * Build the plain-text email body.
   *
   * Example:
   *   Bitcoin price moved significantly.
   *
   *   Current Price:   $63,200
   *   Previous Price:  $61,000
   *   Change:          +3.60%
   *   Window:          5 minutes
   *
   *   Time: 2026-03-09 11:20 UTC
   */
  private buildTextBody(payload: MailAlertPayload): string {
    const sign = payload.changePercent >= 0 ? '+' : '';
    const timeStr = payload.triggeredAt
      .toISOString()
      .replace('T', ' ')
      .substring(0, 16);

    const windowLine =
      payload.alertType === 'PRICE_LEVEL_CROSS'
        ? `Level:           $${payload.priceLevel?.toLocaleString()}`
        : `Window:          ${payload.windowMinutes} minute${payload.windowMinutes === 1 ? '' : 's'}`;

    return [
      'Bitcoin price moved significantly.',
      '',
      `Current Price:   $${payload.currentPrice.toLocaleString()}`,
      `Previous Price:  $${payload.previousPrice.toLocaleString()}`,
      `Change:          ${sign}${payload.changePercent.toFixed(2)}%`,
      windowLine,
      '',
      `Time: ${timeStr} UTC`,
    ].join('\n');
  }

  /**
   * POST the message to Mailgun's /v3/{domain}/messages endpoint.
   * Uses form-encoded body as required by the API.
   */
  private async sendViaMailgun(subject: string, text: string): Promise<void> {
    if (!this.apiKey || !this.domain) {
      this.logger.warn(
        '[Mail] MAILGUN_API_KEY or MAILGUN_DOMAIN is not set — skipping send.',
      );
      return;
    }

    // Build form-encoded payload (Mailgun requires multipart/form-data or
    // application/x-www-form-urlencoded for the messages endpoint)
    const params = new URLSearchParams();
    params.append('from', this.from);
    params.append('to', this.recipient);
    params.append('subject', subject);
    params.append('text', text);

    try {
      const { data, status } = await this.http.post(
        `/v3/${this.domain}/messages`,
        params,
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );

      this.logger.log(
        `[Mail] Alert sent via Mailgun — status: ${status}, id: ${(data as any)?.id ?? 'n/a'}`,
      );
    } catch (err) {
      if (axios.isAxiosError(err)) {
        this.logger.error(
          `[Mail] Mailgun error: ${err.response?.status} — ` +
            `${JSON.stringify(err.response?.data)}`,
        );
      } else {
        this.logger.error(`[Mail] Unexpected error: ${(err as Error).message}`);
      }
      // Do not rethrow — a mail failure must not crash the alert pipeline
    }
  }
}
