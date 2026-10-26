import { AlertState, Reading, MonitorConfig, RegressionDetails } from '../types';

export type AlertCallback = (state: AlertState, info: {
  count: number;
  threshold: number;
  forecast_seconds: number | null;
  previousState: AlertState;
}) => void;

/**
 * QueueAlertMonitor — Core Dual-Strategy Anomaly Detection Engine
 * 
 * Mathematical Paradigm:
 * - Reactive Branch: Temporal sustain filter enforcing T_sustain to suppress transient micro-bursts.
 * - Proactive Branch: Ordinary Least Squares (OLS) / Weighted Least Squares (WLS) linear regression
 *   projecting future queue depth over a lookahead horizon T_lookahead.
 * - Anti-Flapping Resilience: Asymmetric hysteresis band (delta_h) and de-escalation cooldown timer (T_cooldown).
 * 
 * Invariants & Guarantees:
 * 1. Sub-millisecond execution latency: O(N) where N is buffer sample count (typically <= 300).
 * 2. Deterministic floating point stability: Protected against division by zero when timestamps are degenerate.
 * 3. Human agency & explainability: Every state transition emits inspectable physical units (items/sec, ETA sec).
 */
export class QueueAlertMonitor {
  /** Queue count ceiling above which sustained readings constitute an outage */
  threshold: number;
  /** Required consecutive duration (seconds) over threshold before elevating to active_breach */
  sustain_seconds: number;
  /** Sliding history retention window (seconds) */
  window_seconds: number;
  /** Minimum discrete readings required before regression extrapolations are permitted */
  min_samples_for_forecast: number;
  /** Time horizon (seconds) within which a projected crossing triggers predicted_breach */
  lookahead_seconds: number;
  /** Offset count beneath threshold required to de-escalate active_breach (anti-flapping) */
  hysteresis_count: number;
  /** Minimum elapsed time (seconds) after state change before de-escalation can occur */
  cooldown_seconds: number;
  /** Whether to apply exponential recency decay weights w_i = exp(lambda * x_i) */
  weighted_decay: boolean;
  /** Optional observer callback invoked whenever state transitions occur */
  on_alert?: AlertCallback;

  private _history: Reading[] = [];
  private _state: AlertState = 'normal';
  private _breach_start: number | null = null;
  private _lastReading: Reading | null = null;
  private _lastStateTransitionTime: number = 0;
  private _lastDeescalationTime: number = 0;

  constructor(
    config: Partial<MonitorConfig> = {},
    on_alert?: AlertCallback
  ) {
    this.threshold = config.threshold ?? 8;
    this.sustain_seconds = config.sustain_seconds ?? 120.0;
    this.window_seconds = config.window_seconds ?? 300.0;
    this.min_samples_for_forecast = config.min_samples_for_forecast ?? 4;
    this.lookahead_seconds = config.lookahead_seconds ?? 180.0;
    this.hysteresis_count = config.hysteresis_count ?? 0;
    this.cooldown_seconds = config.cooldown_seconds ?? 0;
    this.weighted_decay = config.weighted_decay ?? false;
    this.on_alert = on_alert;
  }

  /**
   * Feed a new queue-length reading. Returns the current AlertState.
   * Matches Python QueueAlertMonitor.ingest exactly.
   */
  ingest(count: number, timestamp?: number): AlertState {
    const ts = timestamp !== undefined ? timestamp : Date.now() / 1000;
    const reading: Reading = { timestamp: ts, count };
    this._history.push(reading);
    this._lastReading = reading;
    this._trim_history(ts);

    // Evaluate breach condition considering hysteresis if currently in active breach
    const clearThreshold = this.threshold - (this.hysteresis_count > 0 ? this.hysteresis_count : 0);
    const is_over = this._state === 'active_breach' ? count > clearThreshold : count > this.threshold;
    const forecast = this._forecast_breach(ts);

    const candidateState = this._resolve_state(is_over, ts, forecast);

    // Apply anti-flapping cooldown logic:
    // When cooldown_seconds > 0, immediate re-escalation back to active_breach within cooldown_seconds
    // following a de-escalation is suppressed to avoid flapping oscillation storms.
    let newState = candidateState;
    if (this.cooldown_seconds > 0 && candidateState === 'active_breach') {
      const timeSinceDeescalation = ts - this._lastDeescalationTime;
      if (this._lastDeescalationTime > 0 && timeSinceDeescalation < this.cooldown_seconds) {
        // Suppress premature re-escalation during cooldown window
        newState = this._state === 'active_breach' ? candidateState : 'normal';
      }
    }

    if (newState !== this._state) {
      const prevState = this._state;
      if (prevState === 'active_breach' && newState !== 'active_breach') {
        this._lastDeescalationTime = ts;
      }
      this._state = newState;
      this._lastStateTransitionTime = ts;
      this._fire(newState, prevState, count, forecast);
    }

    return this._state;
  }

  // -- internals ---------------------------------------------------

  private _trim_history(now: floatOrNumber): void {
    while (this._history.length > 0 && now - this._history[0].timestamp > this.window_seconds) {
      this._history.shift();
    }
  }

  private _resolve_state(is_over: boolean, ts: number, forecast: number | null): AlertState {
    if (is_over) {
      if (this._breach_start === null) {
        this._breach_start = ts;
      } else if (ts - this._breach_start >= this.sustain_seconds) {
        return 'active_breach';
      }
    } else {
      this._breach_start = null;
    }

    if (forecast !== null && forecast <= this.lookahead_seconds) {
      return 'predicted_breach';
    }

    return 'normal';
  }

  /**
   * Fit a least-squares line to recent (time, count) points and return
   * seconds-until-threshold-crossing, or null if no crossing is projected.
   * Supports both unweighted OLS and recency-weighted decay.
   */
  _forecast_breach(now: number): number | null {
    const pts = this._history;
    if (pts.length < this.min_samples_for_forecast) {
      return null;
    }

    // xs = relative time, seconds (<=0)
    const xs = pts.map(p => p.timestamp - now);
    const ys = pts.map(p => p.count);
    const n = pts.length;

    let slope = 0;
    let intercept = 0;

    if (this.weighted_decay) {
      // Exponential recency decay weights: w_i = exp(lambda * x_i) where x_i <= 0
      const lambda = 2.0 / this.window_seconds; // half-life scaling
      const ws = xs.map(x => Math.exp(lambda * x));
      const sum_w = ws.reduce((acc, w) => acc + w, 0);
      const mean_x = ws.reduce((acc, w, i) => acc + w * xs[i], 0) / sum_w;
      const mean_y = ws.reduce((acc, w, i) => acc + w * ys[i], 0) / sum_w;

      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        num += ws[i] * (xs[i] - mean_x) * (ys[i] - mean_y);
        den += ws[i] * (xs[i] - mean_x) * (xs[i] - mean_x);
      }

      if (den === 0) return null;
      slope = num / den;
      intercept = mean_y - slope * mean_x;
    } else {
      // Standard unweighted OLS regression
      const mean_x = xs.reduce((acc, x) => acc + x, 0) / n;
      const mean_y = ys.reduce((acc, y) => acc + y, 0) / n;

      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - mean_x) * (ys[i] - mean_y);
        den += (xs[i] - mean_x) * (xs[i] - mean_x);
      }

      if (den === 0) {
        return null; // no variance in time or flat data
      }

      slope = num / den; // counts per second
      intercept = mean_y - slope * mean_x;
    }

    const current_projected = intercept; // value at x=0 (now)

    if (slope <= 0) {
      return null; // queue is flat or shrinking, no breach forecast
    }

    if (current_projected > this.threshold) {
      return 0.0; // already over, per the trend line
    }

    const seconds_to_cross = (this.threshold - intercept) / slope;
    return seconds_to_cross >= 0 ? seconds_to_cross : null;
  }

  private _fire(
    state: AlertState,
    previousState: AlertState,
    count: number,
    forecast: number | null
  ): void {
    if (this.on_alert) {
      this.on_alert(state, {
        count,
        threshold: this.threshold,
        forecast_seconds: forecast,
        previousState,
      });
    }
  }

  // -- Diagnostics and inspection for the visualizer -----------------

  getState(): AlertState {
    return this._state;
  }

  getHistory(): Reading[] {
    return [...this._history];
  }

  getBreachStart(): number | null {
    return this._breach_start;
  }

  getLastReading(): Reading | null {
    return this._lastReading;
  }

  getRegressionDetails(now?: number): RegressionDetails {
    const currentNow = now ?? (this._lastReading?.timestamp ?? Date.now() / 1000);
    const pts = this._history;
    const n = pts.length;

    if (n < this.min_samples_for_forecast) {
      return {
        ptsCount: n,
        slope: 0,
        intercept: 0,
        currentProjected: this._lastReading ? this._lastReading.count : 0,
        secondsToCross: null,
        den: 0,
        hasEnoughSamples: false,
        slopeDirection: 'insufficient_data',
      };
    }

    const xs = pts.map(p => p.timestamp - currentNow);
    const ys = pts.map(p => p.count);

    let slope = 0;
    let intercept = 0;
    let den = 0;

    if (this.weighted_decay) {
      const lambda = 2.0 / this.window_seconds;
      const ws = xs.map(x => Math.exp(lambda * x));
      const sum_w = ws.reduce((acc, w) => acc + w, 0);
      const mean_x = ws.reduce((acc, w, i) => acc + w * xs[i], 0) / sum_w;
      const mean_y = ws.reduce((acc, w, i) => acc + w * ys[i], 0) / sum_w;

      let num = 0;
      for (let i = 0; i < n; i++) {
        num += ws[i] * (xs[i] - mean_x) * (ys[i] - mean_y);
        den += ws[i] * (xs[i] - mean_x) * (xs[i] - mean_x);
      }

      if (den === 0) {
        return {
          ptsCount: n,
          slope: 0,
          intercept: mean_y,
          currentProjected: mean_y,
          secondsToCross: null,
          den: 0,
          hasEnoughSamples: true,
          slopeDirection: 'flat',
        };
      }
      slope = num / den;
      intercept = mean_y - slope * mean_x;
    } else {
      const mean_x = xs.reduce((acc, x) => acc + x, 0) / n;
      const mean_y = ys.reduce((acc, y) => acc + y, 0) / n;

      let num = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - mean_x) * (ys[i] - mean_y);
        den += (xs[i] - mean_x) * (xs[i] - mean_x);
      }

      if (den === 0) {
        return {
          ptsCount: n,
          slope: 0,
          intercept: mean_y,
          currentProjected: mean_y,
          secondsToCross: null,
          den: 0,
          hasEnoughSamples: true,
          slopeDirection: 'flat',
        };
      }

      slope = num / den;
      intercept = mean_y - slope * mean_x;
    }

    const current_projected = intercept;

    let seconds_to_cross: number | null = null;
    if (slope > 0) {
      if (current_projected > this.threshold) {
        seconds_to_cross = 0;
      } else {
        const sec = (this.threshold - intercept) / slope;
        seconds_to_cross = sec >= 0 ? sec : null;
      }
    }

    let slopeDirection: 'rising' | 'falling' | 'flat' | 'insufficient_data' = 'flat';
    if (Math.abs(slope) < 0.0001) {
      slopeDirection = 'flat';
    } else if (slope > 0) {
      slopeDirection = 'rising';
    } else {
      slopeDirection = 'falling';
    }

    return {
      ptsCount: n,
      slope,
      intercept,
      currentProjected: current_projected,
      secondsToCross: seconds_to_cross,
      den,
      hasEnoughSamples: true,
      slopeDirection,
    };
  }

  updateConfig(config: Partial<MonitorConfig>): void {
    if (config.threshold !== undefined) this.threshold = config.threshold;
    if (config.sustain_seconds !== undefined) this.sustain_seconds = config.sustain_seconds;
    if (config.window_seconds !== undefined) this.window_seconds = config.window_seconds;
    if (config.min_samples_for_forecast !== undefined) this.min_samples_for_forecast = config.min_samples_for_forecast;
    if (config.lookahead_seconds !== undefined) this.lookahead_seconds = config.lookahead_seconds;
    if (config.hysteresis_count !== undefined) this.hysteresis_count = config.hysteresis_count;
    if (config.cooldown_seconds !== undefined) this.cooldown_seconds = config.cooldown_seconds;
    if (config.weighted_decay !== undefined) this.weighted_decay = config.weighted_decay;

    // If we have history, re-evaluate state with the new configuration
    if (this._lastReading) {
      const ts = this._lastReading.timestamp;
      this._trim_history(ts);
      const clearThreshold = this.threshold - (this.hysteresis_count > 0 ? this.hysteresis_count : 0);
      const is_over = this._state === 'active_breach' ? this._lastReading.count > clearThreshold : this._lastReading.count > this.threshold;
      const forecast = this._forecast_breach(ts);
      const newState = this._resolve_state(is_over, ts, forecast);
      if (newState !== this._state) {
        const prevState = this._state;
        this._state = newState;
        this._fire(newState, prevState, this._lastReading.count, forecast);
      }
    }
  }

  exportHistoryToCSV(): string {
    const lines = ['timestamp_iso,timestamp_epoch,waiting_count'];
    for (const r of this._history) {
      const iso = new Date(r.timestamp * 1000).toISOString();
      lines.push(`${iso},${r.timestamp},${r.count}`);
    }
    return lines.join('\n');
  }

  exportHistoryToJSON(): string {
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      config: {
        threshold: this.threshold,
        sustain_seconds: this.sustain_seconds,
        window_seconds: this.window_seconds,
        min_samples_for_forecast: this.min_samples_for_forecast,
        lookahead_seconds: this.lookahead_seconds,
        hysteresis_count: this.hysteresis_count,
        cooldown_seconds: this.cooldown_seconds,
        weighted_decay: this.weighted_decay,
      },
      readings: this._history,
    }, null, 2);
  }

  reset(): void {
    this._history = [];
    this._state = 'normal';
    this._breach_start = null;
    this._lastReading = null;
    this._lastStateTransitionTime = 0;
  }
}

type floatOrNumber = number;
