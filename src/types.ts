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
  hysteresis_count?: number;       // clear threshold offset (default: 1)
  cooldown_seconds?: number;       // anti-flapping minimum hold (default: 30s)
  weighted_decay?: boolean;        // whether to weight recent readings higher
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

export type BenchmarkScenarioId =
  | 'transient_microburst'
  | 'gradual_capacity_creep'
  | 'oscillating_sine_wave'
  | 'cascading_surge';

export interface BenchmarkScenario {
  id: BenchmarkScenarioId;
  name: string;
  category: string;
  description: string;
  sampleIntervalSeconds: number;
  readings: number[];
  expectedBreach: boolean;
  benchmarkGoal: string;
}

export interface StrategyBenchmarkResult {
  strategyName: string;
  alertsFired: number;
  falsePositives: number;
  falseNegatives: number;
  leadTimeSeconds: number; // average advance warning before breach
  alertFatigueReduction: number; // percentage
  precision: number;
  recall: number;
  f1Score: number;
}

export interface BenchmarkRunReport {
  scenarioId: BenchmarkScenarioId;
  scenarioName: string;
  totalSamples: number;
  durationSeconds: number;
  results: Record<'raw' | 'sustain_only' | 'dual_engine', StrategyBenchmarkResult>;
}

export type WebhookServiceType = 'slack' | 'pagerduty' | 'generic';

export interface WebhookConfig {
  service: WebhookServiceType;
  endpointUrl: string;
  channelName?: string;
  routingKey?: string;
  enabled: boolean;
}

export interface WebhookDispatchEvent {
  id: string;
  timestamp: number;
  service: WebhookServiceType;
  status: 'delivered' | 'pending' | 'simulated';
  statusCode: number;
  payload: Record<string, unknown>;
}
