import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(3000),

  // Redis
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),

  // CoinGecko
  COINGECKO_API_URL: Joi.string()
    .uri()
    .default('https://api.coingecko.com/api/v3'),
  COINGECKO_API_KEY: Joi.string().allow('').optional(),

  // Price check
  PRICE_CHECK_INTERVAL_MS: Joi.number().min(10000).default(60000),
  PRICE_HISTORY_TTL_SECONDS: Joi.number().min(300).default(1800),

  // Alert thresholds
  ALERT_THRESHOLD_SHORT_PERCENT: Joi.number().positive().default(3),
  ALERT_THRESHOLD_SHORT_WINDOW_MINUTES: Joi.number().positive().default(5),
  ALERT_THRESHOLD_LONG_PERCENT: Joi.number().positive().default(5),
  ALERT_THRESHOLD_LONG_WINDOW_MINUTES: Joi.number().positive().default(30),
  ALERT_COOLDOWN_MS: Joi.number().min(0).default(900000),
  ALERT_PRICE_LEVEL: Joi.number().min(0).default(0),

  // Mail
  MAIL_RECIPIENT: Joi.string().email().default('alerts@example.com'),
  MAIL_FROM: Joi.string().default('btc-alerts@example.com'),
  MAIL_LOG_ONLY: Joi.boolean().default(true),
  SMTP_HOST: Joi.string().allow('').optional(),
  SMTP_PORT: Joi.number().default(587),
  SMTP_SECURE: Joi.boolean().default(false),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASS: Joi.string().allow('').optional(),
});
