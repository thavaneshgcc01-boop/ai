import { AlertState, Reading, MonitorConfig, RegressionDetails } from '../types';

export type AlertCallback = (state: AlertState, info: {
  count: number;
  threshold: number;
  forecast_seconds: number | null;
  previousState: AlertState;
}) => void;

export class QueueAlertMonitor {
  threshold: number;
  sustain_seconds: number;
  window_seconds: number;
  min_samples_for_forecast: number;
  lookahead_seconds: number;
  on_alert?: AlertCallback;

  private _history: Reading[] = [];
  private _state: AlertState = 'normal';
  private _breach_start: number | null = null;
  private _lastReading: Reading | null = null;

  constructor(
    config: Partial<MonitorConfig> = {},
    on_alert?: AlertCallback
  ) {
    this.threshold = config.threshold ?? 8;
    this.sustain_seconds = config.sustain_seconds ?? 120.0;
    this.window_seconds = config.window_seconds ?? 300.0;
    this.min_samples_for_forecast = config.min_samples_for_forecast ?? 4;
    this.lookahead_seconds = config.lookahead_seconds ?? 180.0;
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

    const is_over = count > this.threshold;
    const forecast = this._forecast_breach(ts);

    const newState = this._resolve_state(is_over, ts, forecast);

    if (newState !== this._state) {
      const prevState = this._state;
      this._state = newState;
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

    const slope = num / den; // counts per second
    const intercept = mean_y - slope * mean_x;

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

    const mean_x = xs.reduce((acc, x) => acc + x, 0) / n;
    const mean_y = ys.reduce((acc, y) => acc + y, 0) / n;

    let num = 0;
    let den = 0;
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

    const slope = num / den;
    const intercept = mean_y - slope * mean_x;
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

    // If we have history, re-evaluate state with the new configuration
    if (this._lastReading) {
      const ts = this._lastReading.timestamp;
      this._trim_history(ts);
      const is_over = this._lastReading.count > this.threshold;
      const forecast = this._forecast_breach(ts);
      const newState = this._resolve_state(is_over, ts, forecast);
      if (newState !== this._state) {
        const prevState = this._state;
        this._state = newState;
        this._fire(newState, prevState, this._lastReading.count, forecast);
      }
    }
  }

  reset(): void {
    this._history = [];
    this._state = 'normal';
    this._breach_start = null;
    this._lastReading = null;
  }
}

type floatOrNumber = number;
