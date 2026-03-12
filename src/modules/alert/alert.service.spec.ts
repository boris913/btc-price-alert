import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AlertService } from './alert.service';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';

const mockRedisService = {
  get: jest.fn(),
  set: jest.fn(),
};

const mockMailService = {
  sendPriceAlert: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    const config: Record<string, unknown> = {
      'alert.thresholds': [
        { percent: 3, windowMinutes: 5 },
        { percent: 5, windowMinutes: 30 },
      ],
      'alert.cooldownMs': 900_000,
      'alert.priceLevel': 0,
    };
    return config[key];
  }),
};

const buildHistory = (prices: number[], startTs = Date.now() - 300_000) =>
  prices.map((price, i) => ({
    price,
    ts: startTs + i * 60_000,
  }));

describe('AlertService', () => {
  let service: AlertService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertService,
        { provide: RedisService, useValue: mockRedisService },
        { provide: MailService, useValue: mockMailService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AlertService>(AlertService);
    jest.clearAllMocks();
  });

  describe('evaluate', () => {
    it('should skip evaluation if history has fewer than 2 records', async () => {
      await service.evaluate([{ price: 60000, ts: Date.now() }]);
      expect(mockMailService.sendPriceAlert).not.toHaveBeenCalled();
    });

    it('should fire alert when price exceeds threshold with no cooldown', async () => {
      // +3.5% in 5 min window
      const history = buildHistory([61_000, 63_135]);

      mockRedisService.get.mockResolvedValue(null); // no cooldown, no signature
      mockRedisService.set.mockResolvedValue('OK');

      await service.evaluate(history);

      expect(mockMailService.sendPriceAlert).toHaveBeenCalledTimes(1);
    });

    it('should NOT fire alert when cooldown is active', async () => {
      const history = buildHistory([61_000, 63_135]);

      // last alert was 5 minutes ago (< 15 min cooldown)
      mockRedisService.get.mockImplementation((key: string) => {
        if (key === 'btc:last_alert') return String(Date.now() - 5 * 60 * 1000);
        return null;
      });

      await service.evaluate(history);

      expect(mockMailService.sendPriceAlert).not.toHaveBeenCalled();
    });

    it('should NOT fire alert when same signature already sent', async () => {
      const history = buildHistory([61_000, 63_135]);

      mockRedisService.get.mockImplementation((key: string) => {
        if (key === 'btc:last_alert')
          return String(Date.now() - 20 * 60 * 1000); // cooldown expired
        if (key === 'btc:last_alert_signature') return '+3%-5min';
        return null;
      });

      await service.evaluate(history);

      expect(mockMailService.sendPriceAlert).not.toHaveBeenCalled();
    });

    it('should fire alert with new signature after cooldown expires', async () => {
      const history = buildHistory([61_000, 63_135]);

      mockRedisService.get.mockImplementation((key: string) => {
        if (key === 'btc:last_alert')
          return String(Date.now() - 20 * 60 * 1000);
        if (key === 'btc:last_alert_signature') return '-3%-5min'; // different direction
        return null;
      });
      mockRedisService.set.mockResolvedValue('OK');

      await service.evaluate(history);

      expect(mockMailService.sendPriceAlert).toHaveBeenCalledTimes(1);
    });
  });
});
