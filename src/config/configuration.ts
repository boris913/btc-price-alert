export default () => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3000', 10),
  },

  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
  },

  coinGecko: {
    apiUrl: process.env.COINGECKO_API_URL ?? 'https://api.coingecko.com/api/v3',
    apiKey: process.env.COINGECKO_API_KEY ?? undefined,
  },

  priceCheck: {
    intervalMs: parseInt(process.env.PRICE_CHECK_INTERVAL_MS ?? '60000', 10),
    historyTtlSeconds: parseInt(
      process.env.PRICE_HISTORY_TTL_SECONDS ?? '1800',
      10,
    ),
  },

  alert: {
    thresholds: [
      {
        percent: parseFloat(process.env.ALERT_THRESHOLD_SHORT_PERCENT ?? '3'),
        windowMinutes: parseInt(
          process.env.ALERT_THRESHOLD_SHORT_WINDOW_MINUTES ?? '5',
          10,
        ),
      },
      {
        percent: parseFloat(process.env.ALERT_THRESHOLD_LONG_PERCENT ?? '5'),
        windowMinutes: parseInt(
          process.env.ALERT_THRESHOLD_LONG_WINDOW_MINUTES ?? '30',
          10,
        ),
      },
    ],
    cooldownMs: parseInt(process.env.ALERT_COOLDOWN_MS ?? '900000', 10),
    priceLevel: parseFloat(process.env.ALERT_PRICE_LEVEL ?? '0'),
  },

  mail: {
    recipient: process.env.MAIL_RECIPIENT ?? 'alerts@example.com',
    from: process.env.MAIL_FROM ?? 'btc-alerts@example.com',
    logOnly: process.env.MAIL_LOG_ONLY === 'true',
    smtp: {
      host: process.env.SMTP_HOST ?? '',
      port: parseInt(process.env.SMTP_PORT ?? '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
    },
  },
});
