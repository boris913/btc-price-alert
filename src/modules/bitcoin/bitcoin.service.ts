import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { RedisService } from '../redis/redis.service';
import { AlertService } from '../alert/alert.service';
import { REDIS_KEYS } from '../../common/constants/redis-keys.constant';
import type { PriceRecord } from '../../common/interfaces/price-record.interface';
import type { CoinGeckoSimplePriceResponse } from './interfaces/coingecko.interface';
import { SimulationService } from '../simulation/simulation.service';

@Injectable()
export class BitcoinService {
  private readonly logger = new Logger(BitcoinService.name);
  private readonly http: AxiosInstance;
  private readonly historyTtlSeconds: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly alertService: AlertService,
    private readonly simulationService: SimulationService,
  ) {
    const apiUrl = this.configService.get<string>('coinGecko.apiUrl');
    const apiKey = this.configService.get<string>('coinGecko.apiKey');

    this.historyTtlSeconds = this.configService.get<number>(
      'priceCheck.historyTtlSeconds',
    );

    this.http = axios.create({
      baseURL: apiUrl,
      timeout: 10_000,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BTC-Price-Alert/1.0',
      },
    });
  }

  /**
   * Main entry point called by the Bull job processor.
   * 1. Fetch current BTC price
   * 2. Store in Redis history
   * 3. Run alert evaluation
   */
  async checkPrice(): Promise<void> {
    this.logger.debug('Running price check…');

    let currentPrice: number;
    try {
      currentPrice = await this.fetchBTCPrice();
    } catch (err) {
      this.logger.error(`Failed to fetch BTC price: ${err.message}`);
      return;
    }

    this.logger.log(`BTC price: $${currentPrice.toLocaleString()}`);

    const history = await this.storePrice(currentPrice);
    await this.alertService.evaluate(history);
  }

  /**
   * Fetch the current BTC/USD price from CoinGecko.
   */
  async fetchBTCPrice(): Promise<number> {
    
    if (this.simulationService.isEnabled()) {
        const simulated = this.simulationService.getSimulatedPrice();
        this.logger.debug(`[SIMULATION] Returning simulated price: $${simulated}`);
        return simulated;
      }
  
    try {
        const apiKey = this.configService.get<string>('coinGecko.apiKey');
        const params: any = {
          ids: 'bitcoin',
          vs_currencies: 'usd',
        };
        
        // Ajouter la clé API demo si elle existe
        if (apiKey) {
          params['x_cg_demo_api_key'] = apiKey;
        }

        const { data } = await this.http.get<CoinGeckoSimplePriceResponse>(
            '/simple/price',
            { params }, // important : les paramètres doivent être dans l'objet params
          );

        const price = data?.bitcoin?.usd;
        if (!price || typeof price !== 'number') {
          throw new Error('Invalid price response from CoinGecko');
        }
    
        return price;

      } catch (error) {
        if (axios.isAxiosError(error)) {
          this.logger.error(
            `CoinGecko API error: ${error.response?.status} - ${JSON.stringify(error.response?.data)}`
          );
        }
        throw error;
      }

  }

  /**
   * Append the current price to the Redis history, then prune entries
   * older than historyTtlSeconds.
   *
   * Returns the updated (pruned) history.
   */
  async storePrice(price: number): Promise<PriceRecord[]> {
    const now = Date.now();
    const cutoff = now - this.historyTtlSeconds * 1000;

    const history =
      (await this.redisService.getJson<PriceRecord[]>(
        REDIS_KEYS.PRICE_HISTORY,
      )) ?? [];

    // Append new entry
    history.push({ price, ts: now });

    // Prune stale entries
    const pruned = history.filter((r) => r.ts >= cutoff);

    await this.redisService.setJson(
      REDIS_KEYS.PRICE_HISTORY,
      pruned,
      this.historyTtlSeconds + 60, // Redis TTL slightly longer than window
    );

    this.logger.debug(
      `Price history: ${pruned.length} records (oldest: ` +
        `${new Date(pruned[0]?.ts ?? now).toISOString()})`,
    );

    return pruned;
  }

  /**
   * Return the current in-memory price history (read-only, for health checks).
   */
  async getPriceHistory(): Promise<PriceRecord[]> {
    return (
      (await this.redisService.getJson<PriceRecord[]>(
        REDIS_KEYS.PRICE_HISTORY,
      )) ?? []
    );
  }
}
