export interface MailAlertPayload {
  currentPrice: number;
  previousPrice: number;
  changePercent: number;
  windowMinutes: number;
  triggeredAt: Date;
  alertType: 'PRICE_MOVEMENT' | 'PRICE_LEVEL_CROSS';
  /** For level cross alerts */
  priceLevel?: number;
}
