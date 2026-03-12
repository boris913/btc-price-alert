export interface AlertThreshold {
  /** Minimum percentage change to trigger the alert */
  percent: number;
  /** Lookback window in minutes */
  windowMinutes: number;
}

export interface AlertCheckResult {
  triggered: boolean;
  changePercent: number;
  windowMinutes: number;
  currentPrice: number;
  referencePrice: number;
  signature: string;
}
