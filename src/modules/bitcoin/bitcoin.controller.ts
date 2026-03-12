import { Controller, Get, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { BitcoinService } from './bitcoin.service';
import { RedisService } from '../redis/redis.service';

@Controller('bitcoin')
export class BitcoinController {
  private readonly logger = new Logger(BitcoinController.name);

  constructor(
    private readonly bitcoinService: BitcoinService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * GET /bitcoin/health
   * Returns current service health and latest price.
   */
  @Get('health')
  @HttpCode(HttpStatus.OK)
  async health() {
    const [history, redisAlive] = await Promise.all([
      this.bitcoinService.getPriceHistory(),
      this.redisService.ping(),
    ]);

    const latest = history.at(-1) ?? null;

    return {
      status: 'ok',
      redis: redisAlive ? 'connected' : 'disconnected',
      priceHistory: {
        count: history.length,
        latestPrice: latest?.price ?? null,
        latestAt: latest ? new Date(latest.ts).toISOString() : null,
      },
    };
  }

  /**
   * GET /bitcoin/price
   * Trigger an on-demand price fetch (useful for testing).
   */
  @Get('price')
  @HttpCode(HttpStatus.OK)
  async currentPrice() {
    const price = await this.bitcoinService.fetchBTCPrice();
    return { price, currency: 'USD', fetchedAt: new Date().toISOString() };
  }
}
