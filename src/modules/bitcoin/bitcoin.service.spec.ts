import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BitcoinService } from './bitcoin.service';
import { RedisService } from '../redis/redis.service';
import { AlertService } from '../alert/alert.service';

const mockRedisService = {
  getJson: jest.fn(),
  setJson: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
};

const mockAlertService = {
  evaluate: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    const config: Record<string, unknown> = {
      'coinGecko.apiUrl': 'https://api.coingecko.com/api/v3',
      'coinGecko.apiKey': undefined,
      'priceCheck.historyTtlSeconds': 1800,
    };
    return config[key];
  }),
};

describe('BitcoinService', () => {
  let service: BitcoinService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BitcoinService,
        { provide: RedisService, useValue: mockRedisService },
        { provide: AlertService, useValue: mockAlertService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<BitcoinService>(BitcoinService);
    jest.clearAllMocks();
  });

  describe('storePrice', () => {
    it('should append price to empty history', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      mockRedisService.setJson.mockResolvedValue(undefined);

      const result = await service.storePrice(63000);

      expect(result).toHaveLength(1);
      expect(result[0].price).toBe(63000);
      expect(mockRedisService.setJson).toHaveBeenCalledTimes(1);
    });

    it('should prune records older than TTL', async () => {
      const now = Date.now();
      const oldRecord = { price: 60000, ts: now - 2000 * 1000 }; // 33 min ago
      const recentRecord = { price: 62000, ts: now - 60 * 1000 }; // 1 min ago

      mockRedisService.getJson.mockResolvedValue([oldRecord, recentRecord]);
      mockRedisService.setJson.mockResolvedValue(undefined);

      const result = await service.storePrice(63000);

      // oldRecord should be pruned (> 30 min TTL), recentRecord + new = 2
      expect(result).toHaveLength(2);
      expect(result.some((r) => r.price === 60000)).toBe(false);
    });
  });

  describe('getPriceHistory', () => {
    it('should return empty array when no history exists', async () => {
      mockRedisService.getJson.mockResolvedValue(null);
      const history = await service.getPriceHistory();
      expect(history).toEqual([]);
    });
  });
});
