export type AlertState = 'normal' | 'predicted_breach' | 'active_breach';

export interface Reading {
  timestamp: number; // epoch in seconds
  count: number;
}

export type TimeRangeOption = '5m' | '15m' | '30m' | '1h' | '6h' | 'all' | 'custom';

export interface MonitorConfig {
  threshold: number;
  sustain_seconds: number;
  window_seconds: number;
  min_samples_for_forecast: number;
  lookahead_seconds: number;
}

export interface AlertEvent {
  id: string;
  timestamp: number;
  state: AlertState;
  previousState: AlertState;
  count: number;
  threshold: number;
  forecast_seconds: number | null;
  message: string;
}

export interface RegressionDetails {
  ptsCount: number;
  slope: number; // items per second
  intercept: number;
  currentProjected: number;
  secondsToCross: number | null;
  den: number;
  hasEnoughSamples: boolean;
  slopeDirection: 'rising' | 'falling' | 'flat' | 'insufficient_data';
}
