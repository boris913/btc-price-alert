import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import { REDIS_KEYS } from '../../common/constants/redis-keys.constant';
import type { PriceRecord } from '../../common/interfaces/price-record.interface';
import type {
  AlertThreshold,
  AlertCheckResult,
} from './interfaces/alert-threshold.interface';

@Injectable()
export class AlertService {
  private readonly logger = new Logger(AlertService.name);

  private readonly thresholds: AlertThreshold[];
  private readonly cooldownMs: number;
  private readonly priceLevel: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
  ) {
    this.thresholds =
      this.configService.get<AlertThreshold[]>('alert.thresholds');
    this.cooldownMs = this.configService.get<number>('alert.cooldownMs');
    this.priceLevel = this.configService.get<number>('alert.priceLevel');
  }

  /**
   * Evaluate all alert conditions against the current price history.
   * Handles deduplication via cooldown + signature fingerprint.
   */
  async evaluate(history: PriceRecord[]): Promise<void> {
    if (history.length < 2) {
      this.logger.debug('Not enough price history to evaluate alerts');
      return;
    }

    const currentPrice = history[history.length - 1].price;

    // ── 1. Check movement thresholds ─────────────────────────────────────────
    for (const threshold of this.thresholds) {
      const result = this.checkThreshold(history, threshold);

      if (result.triggered) {
        await this.maybeFireAlert(result, 'PRICE_MOVEMENT');
      }
    }

    // ── 2. Check price-level cross ───────────────────────────────────────────
    if (this.priceLevel > 0) {
      await this.checkPriceLevelCross(currentPrice, history);
    }
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  /**
   * Compute percentage change between the oldest price in the window
   * and the most recent price.
   */
  private checkThreshold(
    history: PriceRecord[],
    threshold: AlertThreshold,
  ): AlertCheckResult {
    const now = Date.now();
    const windowMs = threshold.windowMinutes * 60 * 1000;
    const cutoff = now - windowMs;

    // Find oldest record still inside the window
    const inWindow = history.filter((r) => r.ts >= cutoff);

    if (inWindow.length < 2) {
      return {
        triggered: false,
        changePercent: 0,
        windowMinutes: threshold.windowMinutes,
        currentPrice: history[history.length - 1].price,
        referencePrice: history[history.length - 1].price,
        signature: '',
      };
    }

    const referencePrice = inWindow[0].price;
    const currentPrice = inWindow[inWindow.length - 1].price;
    const changePercent =
      ((currentPrice - referencePrice) / referencePrice) * 100;
    const absChange = Math.abs(changePercent);

    const triggered = absChange >= threshold.percent;
    const direction = changePercent >= 0 ? '+' : '-';
    const signature = `${direction}${threshold.percent}%-${threshold.windowMinutes}min`;

    return {
      triggered,
      changePercent,
      windowMinutes: threshold.windowMinutes,
      currentPrice,
      referencePrice,
      signature,
    };
  }

  /**
   * Check if BTC has crossed the configured price level since the last check.
   */
  private async checkPriceLevelCross(
    currentPrice: number,
    history: PriceRecord[],
  ): Promise<void> {
    const lastKnownRaw = await this.redisService.get(
      REDIS_KEYS.LAST_KNOWN_PRICE,
    );
    const lastKnownPrice = lastKnownRaw ? parseFloat(lastKnownRaw) : null;

    // Persist current price for next iteration
    await this.redisService.set(
      REDIS_KEYS.LAST_KNOWN_PRICE,
      String(currentPrice),
    );

    if (lastKnownPrice === null) return;

    const crossed =
      (lastKnownPrice < this.priceLevel && currentPrice >= this.priceLevel) ||
      (lastKnownPrice > this.priceLevel && currentPrice <= this.priceLevel);

    if (!crossed) return;

    const changePercent =
      ((currentPrice - lastKnownPrice) / lastKnownPrice) * 100;

    const result: AlertCheckResult = {
      triggered: true,
      changePercent,
      windowMinutes: 0,
      currentPrice,
      referencePrice: lastKnownPrice,
      signature: `level-cross-${this.priceLevel}`,
    };

    await this.maybeFireAlert(result, 'PRICE_LEVEL_CROSS');
  }

  /**
   * Apply cooldown + signature deduplication, then send the alert.
   */
  private async maybeFireAlert(
    result: AlertCheckResult,
    alertType: 'PRICE_MOVEMENT' | 'PRICE_LEVEL_CROSS',
  ): Promise<void> {
    // ── Guard: cooldown ────────────────────────────────────────────────────
    const lastAlertRaw = await this.redisService.get(
      REDIS_KEYS.LAST_ALERT_TIMESTAMP,
    );
    if (lastAlertRaw) {
      const elapsed = Date.now() - parseInt(lastAlertRaw, 10);
      if (elapsed < this.cooldownMs) {
        const remaining = Math.ceil((this.cooldownMs - elapsed) / 1000 / 60);
        this.logger.debug(
          `[Alert] Cooldown active — skipping "${result.signature}" ` +
            `(${remaining}min remaining)`,
        );
        return;
      }
    }

    // ── Guard: signature fingerprint ───────────────────────────────────────
    const lastSignature = await this.redisService.get(
      REDIS_KEYS.LAST_ALERT_SIGNATURE,
    );
    if (lastSignature === result.signature) {
      this.logger.debug(
        `[Alert] Same signature "${result.signature}" — skipping duplicate`,
      );
      return;
    }

    // ── Fire alert ─────────────────────────────────────────────────────────
    this.logger.log(
      `[Alert] Firing: ${result.signature} | ` +
        `${result.changePercent.toFixed(2)}% in ${result.windowMinutes}min | ` +
        `$${result.currentPrice.toLocaleString()}`,
    );

    await this.mailService.sendPriceAlert({
      currentPrice: result.currentPrice,
      previousPrice: result.referencePrice,
      changePercent: result.changePercent,
      windowMinutes: result.windowMinutes,
      triggeredAt: new Date(),
      alertType,
      priceLevel:
        alertType === 'PRICE_LEVEL_CROSS' ? this.priceLevel : undefined,
    });

    // ── Update deduplication state ─────────────────────────────────────────
    await this.redisService.set(
      REDIS_KEYS.LAST_ALERT_TIMESTAMP,
      String(Date.now()),
    );
    await this.redisService.set(
      REDIS_KEYS.LAST_ALERT_SIGNATURE,
      result.signature,
    );
  }
}
