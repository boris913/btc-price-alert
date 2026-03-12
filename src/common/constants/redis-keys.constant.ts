export const REDIS_KEYS = {
  /**
   * Stores the recent BTC price history as a JSON array of PriceRecord[].
   * TTL: PRICE_HISTORY_TTL_SECONDS (default 30 min)
   */
  PRICE_HISTORY: 'btc:price_history',

  /**
   * Stores the Unix timestamp (ms) of the last alert sent.
   * Used to enforce the cooldown window.
   */
  LAST_ALERT_TIMESTAMP: 'btc:last_alert',

  /**
   * Stores the fingerprint of the last alert sent.
   * e.g. "3%-5min" or "5%-30min"
   * Prevents sending duplicate alerts for the same movement.
   */
  LAST_ALERT_SIGNATURE: 'btc:last_alert_signature',

  /**
   * Stores the last known price used for cross-level detection.
   * e.g. "62000"
   */
  LAST_KNOWN_PRICE: 'btc:last_known_price',
} as const;

export type RedisKey = (typeof REDIS_KEYS)[keyof typeof REDIS_KEYS];
