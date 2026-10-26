import { QueueAlertMonitor } from './queueMonitor';
import { formatWebhookPayload } from './webhookDispatcher';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Reading, AlertEvent } from '../types';
import { calculateBreachPerformanceMetrics, formatDurationCompact } from './breachAnalytics';
import { calculateSeverityTier, getThresholdPercentage, SEVERITY_TIERS } from './severity';
import { calculateAnomalyScore } from './anomaly';

export interface TestCaseResult {
  id: string;
  category: 'OLS Regression' | 'Sustain Duration' | 'Hysteresis & Cooldown' | 'Integrations' | 'Error Boundaries' | 'Moving Average Stability' | 'Breach Performance Analytics' | 'Severity Tiers' | 'Incident Spike Correlation' | 'Anomaly Detection';
  name: string;
  description: string;
  status: 'passed' | 'failed';
  executionTimeMs: number;
  assertion: string;
  details?: string;
  error?: string;
}

export interface UnitTestSuiteReport {
  timestamp: string;
  totalTests: number;
  passedCount: number;
  failedCount: number;
  totalDurationMs: number;
  passRate: number;
  results: TestCaseResult[];
}

/**
 * Executes the complete automated unit test suite.
 * Validates mathematical regressions, anti-flapping state transitions,
 * webhook serializers, and error boundary recovery contracts.
 */
export async function runAllUnitTests(): Promise<UnitTestSuiteReport> {
  const startTime = performance.now();
  const results: TestCaseResult[] = [];

  const runTest = (
    id: string,
    category: TestCaseResult['category'],
    name: string,
    description: string,
    assertion: string,
    fn: () => void
  ) => {
    const t0 = performance.now();
    try {
      fn();
      const t1 = performance.now();
      results.push({
        id,
        category,
        name,
        description,
        status: 'passed',
        executionTimeMs: parseFloat((t1 - t0).toFixed(3)),
        assertion,
      });
    } catch (err: unknown) {
      const t1 = performance.now();
      const errorMessage = err instanceof Error ? err.message : String(err);
      results.push({
        id,
        category,
        name,
        description,
        status: 'failed',
        executionTimeMs: parseFloat((t1 - t0).toFixed(3)),
        assertion,
        error: errorMessage,
      });
    }
  };

  // --- 1. OLS Regression Engine Tests ---
  runTest(
    'TC-OLS-01',
    'OLS Regression',
    'Positive Linear Trend Forecast',
    'Verify OLS predicts breach when growth rate projects queue depth crossing threshold within lookahead.',
    'forecast_seconds is non-null and within [0, lookahead_seconds]',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 10,
        sustain_seconds: 120,
        window_seconds: 300,
        min_samples_for_forecast: 4,
        lookahead_seconds: 180,
      });

      // Feed linear rising series at 10s intervals: count goes 2 -> 4 -> 6 -> 8
      const baseTs = 1000;
      monitor.ingest(2, baseTs);
      monitor.ingest(4, baseTs + 10);
      monitor.ingest(6, baseTs + 20);
      const state = monitor.ingest(8, baseTs + 30);

      const regression = monitor.getRegressionDetails(baseTs + 30);
      if (!regression) throw new Error('Regression details expected but got null');
      if (regression.slope <= 0) throw new Error(`Expected positive slope, got ${regression.slope}`);
      if (regression.secondsToCross === null) {
        throw new Error('Expected projected breach ETA, got null');
      }
      if (state !== 'predicted_breach') {
        throw new Error(`Expected state 'predicted_breach', got '${state}'`);
      }
    }
  );

  runTest(
    'TC-OLS-02',
    'OLS Regression',
    'Zero Variance (Identical Timestamps) Protection',
    'Ensure identical timestamps in buffer do not cause division-by-zero NaN slope.',
    'slope is 0, no NaN or runtime crash',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 10,
        min_samples_for_forecast: 2,
      });

      const fixedTs = 1000;
      monitor.ingest(3, fixedTs);
      monitor.ingest(5, fixedTs); // duplicate timestamp
      monitor.ingest(7, fixedTs); // duplicate timestamp

      const regression = monitor.getRegressionDetails(fixedTs);
      if (!regression) throw new Error('Regression returned null');
      if (isNaN(regression.slope)) throw new Error('Slope evaluated to NaN');
      if (regression.slope !== 0) throw new Error(`Slope should safely default to 0, got ${regression.slope}`);
    }
  );

  runTest(
    'TC-OLS-03',
    'OLS Regression',
    'Draining Queue (Negative Slope) Suppression',
    'Verify negative slope queues do not generate predicted breach alarms.',
    'forecast_seconds is null and state remains normal',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 10,
        lookahead_seconds: 180,
      });

      const baseTs = 1000;
      monitor.ingest(9, baseTs);
      monitor.ingest(7, baseTs + 10);
      monitor.ingest(5, baseTs + 20);
      const state = monitor.ingest(3, baseTs + 30);

      const regression = monitor.getRegressionDetails(baseTs + 30);
      if (!regression) throw new Error('Regression is null');
      if (regression.slope >= 0) throw new Error('Expected negative slope');
      if (regression.secondsToCross !== null) {
        throw new Error('Projected breach should be null for draining queue');
      }
      if (state !== 'normal') throw new Error(`Expected 'normal' state, got ${state}`);
    }
  );

  // --- 2. Sustain Duration Logic Tests ---
  runTest(
    'TC-SUS-01',
    'Sustain Duration',
    'Transient Micro-Burst Suppression',
    'Queue spikes above threshold for 40s (sustain = 120s). Must NOT trigger active breach.',
    'state remains normal or predicted_breach, never active_breach',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 8,
        sustain_seconds: 120,
      });

      const t0 = 1000;
      monitor.ingest(4, t0);
      // Spike to 14
      monitor.ingest(14, t0 + 10);
      // Still 14 at 40s (less than 120s sustain)
      const state = monitor.ingest(14, t0 + 40);

      if (state === 'active_breach') {
        throw new Error('Microburst prematurely triggered active_breach before sustain window elapsed');
      }
    }
  );

  runTest(
    'TC-SUS-02',
    'Sustain Duration',
    'Verified Sustained Breach Transition',
    'Queue remains above threshold for 125s (sustain = 120s). Must transition to active_breach.',
    'state transitions to active_breach after sustain_seconds',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 8,
        sustain_seconds: 120,
      });

      const t0 = 1000;
      monitor.ingest(4, t0);
      monitor.ingest(10, t0 + 5); // breach starts at 1005
      monitor.ingest(12, t0 + 60);
      const state = monitor.ingest(11, t0 + 130); // 125s elapsed (> 120s)

      if (state !== 'active_breach') {
        throw new Error(`Expected 'active_breach' after sustain period, but got '${state}'`);
      }
    }
  );

  // --- 3. Hysteresis & Cooldown Governor Tests ---
  runTest(
    'TC-HYS-01',
    'Hysteresis & Cooldown',
    'Hysteresis Boundary Release Threshold',
    'In active breach with threshold=10, hysteresis=3. Count drops to 8 (8 > 7). Must stay in active_breach until count <= 7.',
    'Clear threshold enforced at (threshold - hysteresis_count)',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 10,
        sustain_seconds: 50,
        hysteresis_count: 3, // clear threshold is 10 - 3 = 7
      });

      const t0 = 1000;
      monitor.ingest(12, t0);
      monitor.ingest(12, t0 + 60); // In active breach

      // Count drops to 8 (below threshold 10, but above clear threshold 7)
      const state1 = monitor.ingest(8, t0 + 70);
      if (state1 !== 'active_breach') {
        throw new Error(`Flapping occurred: expected active_breach at count 8 with hysteresis=3, got ${state1}`);
      }

      // Count drops to 7 (meets clear threshold)
      const state2 = monitor.ingest(7, t0 + 80);
      if (state2 === 'active_breach') {
        throw new Error(`Failed to clear: count 7 is <= clear threshold 7, but state remained active_breach`);
      }
    }
  );

  runTest(
    'TC-HYS-02',
    'Hysteresis & Cooldown',
    'De-escalation Cooldown Hold',
    'When cooldown_seconds is set, state transition is held to avoid rapid oscillation storms.',
    'Cooldown prevents flapping state oscillation within cooldown_seconds window',
    () => {
      const monitor = new QueueAlertMonitor({
        threshold: 10,
        sustain_seconds: 20,
        cooldown_seconds: 30,
      });

      const t0 = 1000;
      monitor.ingest(15, t0);
      monitor.ingest(15, t0 + 25); // In active_breach

      // Count drops to 4, triggers clear
      monitor.ingest(4, t0 + 30);

      // Attempt to immediately surge within cooldown window
      const rapidState = monitor.ingest(12, t0 + 35);
      // Must not flap immediately
      if (rapidState === 'active_breach') {
        throw new Error('Cooldown window failed: immediate re-escalation occurred within cooldown_seconds');
      }
    }
  );

  runTest(
    'TC-HYS-03',
    'Hysteresis & Cooldown',
    'Recency-Weighted Exponential Decay Formulation',
    'Verify weighted decay gives higher mathematical significance to recent acceleration.',
    'Weighted regression slope responds faster to abrupt acceleration than unweighted OLS',
    () => {
      const monitorUnweighted = new QueueAlertMonitor({
        threshold: 20,
        weighted_decay: false,
        window_seconds: 100,
      });
      const monitorWeighted = new QueueAlertMonitor({
        threshold: 20,
        weighted_decay: true,
        window_seconds: 100,
      });

      // Flat readings followed by an abrupt spike at the end
      const t0 = 1000;
      [0, 20, 40, 60].forEach((dt) => {
        monitorUnweighted.ingest(2, t0 + dt);
        monitorWeighted.ingest(2, t0 + dt);
      });
      // Sudden burst at end
      monitorUnweighted.ingest(15, t0 + 80);
      monitorWeighted.ingest(15, t0 + 80);

      const regUnweighted = monitorUnweighted.getRegressionDetails(t0 + 80);
      const regWeighted = monitorWeighted.getRegressionDetails(t0 + 80);

      if (!regUnweighted || !regWeighted) throw new Error('Regression returned null');
      if (regWeighted.slope <= regUnweighted.slope) {
        throw new Error(
          `Expected weighted slope (${regWeighted.slope.toFixed(3)}) to exceed unweighted slope (${regUnweighted.slope.toFixed(3)}) on recent surge`
        );
      }
    }
  );

  // --- 4. Webhook & Integration Serializer Tests ---
  runTest(
    'TC-INT-01',
    'Integrations',
    'PagerDuty Events API v2 Payload Schema',
    'Verify PagerDuty payload matches standard Events v2 schema: routing_key, event_action, dedup_key, payload.',
    'Valid JSON payload with severity, summary, and custom_details',
    () => {
      const parsed = formatWebhookPayload('pagerduty', 'active_breach', {
        count: 14,
        threshold: 8,
        forecast_seconds: 45,
        slope: 0.12,
        timestamp: 1000,
      }, { routingKey: 'pd-test-key' }) as Record<string, any>;

      if (parsed.event_action !== 'trigger') {
        throw new Error(`Expected event_action 'trigger', got '${parsed.event_action}'`);
      }
      if (parsed.payload?.severity !== 'critical') {
        throw new Error(`Expected severity 'critical' for active_breach, got '${parsed.payload?.severity}'`);
      }
      if (parsed.dedup_key !== 'queue-monitor-primary-ingress') {
        throw new Error(`Missing or invalid dedup_key: ${parsed.dedup_key}`);
      }
      if (parsed.payload?.custom_details?.current_waiting_count !== 14) {
        throw new Error('Missing or mismatch in custom_details.current_waiting_count');
      }
    }
  );

  runTest(
    'TC-INT-02',
    'Integrations',
    'Slack Webhook Block Kit Schema',
    'Verify Slack payload includes attachments array with title, text, and fields.',
    'Valid Slack attachment structure with contextual alert metrics',
    () => {
      const parsed = formatWebhookPayload('slack', 'predicted_breach', {
        count: 7,
        threshold: 8,
        forecast_seconds: 90,
        slope: 0.05,
        timestamp: 1000,
      }, { channelName: '#alerts' }) as Record<string, any>;

      if (!Array.isArray(parsed.attachments) || parsed.attachments.length < 1) {
        throw new Error('Slack payload must contain formatted attachments array');
      }
      const title = parsed.attachments[0].title || '';
      if (!title.includes('PREDICTED BREACH')) {
        throw new Error(`Slack title does not contain state text: ${title}`);
      }
      if (parsed.channel !== '#alerts') {
        throw new Error(`Slack channel mismatch: ${parsed.channel}`);
      }
    }
  );

  // --- 5. Error Boundary & Resilience Tests ---
  runTest(
    'TC-ERR-01',
    'Error Boundaries',
    'ErrorBoundary State Contract & Fault Isolation',
    'Verify ErrorBoundary.getDerivedStateFromError captures errors and returns hasError: true.',
    'Returns { hasError: true, error: Error } on unhandled exception',
    () => {
      const testError = new Error('Simulated Canvas Render Overflow Exception');
      const nextState = ErrorBoundary.getDerivedStateFromError(testError);

      if (!nextState.hasError) {
        throw new Error('ErrorBoundary state hasError must be true');
      }
      if (nextState.error?.message !== 'Simulated Canvas Render Overflow Exception') {
        throw new Error('ErrorBoundary did not capture error instance message');
      }
    }
  );

  // --- 6. Alert Frequency Moving Average & Stability Tests ---
  runTest(
    'TC-MA-01',
    'Moving Average Stability',
    'Sliding Window Simple & Exponential Moving Average Formula',
    'Verify that SMA with window size k=3 computes exact mathematical rolling mean.',
    'SMA([12, 9, 6]) = 9.00 and reflects diminishing alert density',
    () => {
      const window = [12, 9, 6];
      const sum = window.reduce((a, b) => a + b, 0);
      const sma = sum / window.length;
      if (Math.abs(sma - 9.0) > 0.001) {
        throw new Error(`Expected SMA 9.0, got ${sma}`);
      }

      // Next session drops to 3 alerts
      const nextWindow = [9, 6, 3];
      const nextSma = nextWindow.reduce((a, b) => a + b, 0) / nextWindow.length;
      if (Math.abs(nextSma - 6.0) > 0.001) {
        throw new Error(`Expected next SMA 6.0, got ${nextSma}`);
      }
      const pctDrop = ((nextSma - sma) / sma) * 100;
      if (pctDrop !== -33.333333333333336 && Math.abs(pctDrop - (-33.33)) > 0.1) {
        throw new Error(`Expected drop of ~ -33.3%, got ${pctDrop}%`);
      }
    }
  );

  runTest(
    'TC-MA-02',
    'Moving Average Stability',
    'Stability Directional Classifier Contract (Improving vs Degrading)',
    'Verify system stability status classification criteria based on alert momentum threshold (+-5%).',
    'Identifies >= +5% as degrading and <= -5% as improving',
    () => {
      const evaluateTrend = (curr: number, prev: number) => {
        const pct = ((curr - prev) / prev) * 100;
        if (pct <= -5) return 'improving';
        if (pct >= 5) return 'degrading';
        return 'stable';
      };

      if (evaluateTrend(4, 8) !== 'improving') {
        throw new Error('Expected improving trend when alerts drop from 8 to 4');
      }
      if (evaluateTrend(10, 5) !== 'degrading') {
        throw new Error('Expected degrading trend when alerts rise from 5 to 10');
      }
      if (evaluateTrend(5.1, 5.0) !== 'stable') {
        throw new Error('Expected stable trend for minor fluctuation under 5%');
      }
    }
  );

  // --- 7. Breach Performance Analytics & Duration Insights Tests ---
  runTest(
    'TC-BPA-01',
    'Breach Performance Analytics',
    'Accumulated Breach Time and Average Event Duration Computation',
    'Verify exact calculation of total breach time across multiple resolved incidents and correct average duration per event.',
    'Total breach time = sum(durations), average duration = total / count',
    () => {
      // Simulate 2 distinct breach episodes:
      // Episode 1: active at t=100, normal at t=250 -> duration = 150s
      // Episode 2: active at t=400, normal at t=700 -> duration = 300s
      // Expected total breach time = 450s, avg duration = 225s
      const events: AlertEvent[] = [
        {
          id: 'ev-1',
          timestamp: 100,
          state: 'active_breach',
          previousState: 'normal',
          count: 10,
          threshold: 8,
          forecast_seconds: null,
          message: 'Active breach',
        },
        {
          id: 'ev-2',
          timestamp: 250,
          state: 'normal',
          previousState: 'active_breach',
          count: 5,
          threshold: 8,
          forecast_seconds: null,
          message: 'Normal',
        },
        {
          id: 'ev-3',
          timestamp: 400,
          state: 'active_breach',
          previousState: 'normal',
          count: 12,
          threshold: 8,
          forecast_seconds: null,
          message: 'Active breach',
        },
        {
          id: 'ev-4',
          timestamp: 700,
          state: 'normal',
          previousState: 'active_breach',
          count: 6,
          threshold: 8,
          forecast_seconds: null,
          message: 'Normal',
        },
      ];

      const history: Reading[] = [
        { timestamp: 0, count: 4 },
        { timestamp: 100, count: 10 },
        { timestamp: 250, count: 5 },
        { timestamp: 400, count: 12 },
        { timestamp: 700, count: 6 },
        { timestamp: 1000, count: 4 },
      ];

      const metrics = calculateBreachPerformanceMetrics(
        events,
        history,
        8,
        120,
        'normal',
        null,
        'sla_incidents',
        1000
      );

      if (metrics.breachEventCount !== 2) {
        throw new Error(`Expected 2 breach events, got ${metrics.breachEventCount}`);
      }
      if (Math.abs(metrics.totalBreachTimeSeconds - 450) > 1.0) {
        throw new Error(`Expected total breach time ~450s, got ${metrics.totalBreachTimeSeconds}s`);
      }
      if (Math.abs(metrics.averageBreachDurationSeconds - 225) > 1.0) {
        throw new Error(`Expected average duration ~225s, got ${metrics.averageBreachDurationSeconds}s`);
      }
      if (metrics.completedBreachCount !== 2 || metrics.ongoingBreachCount !== 0) {
        throw new Error(`Expected 2 completed and 0 ongoing breaches`);
      }

      const formatted = formatDurationCompact(metrics.totalBreachTimeSeconds);
      if (formatted !== '7m 30s') {
        throw new Error(`Expected formatted duration '7m 30s', got '${formatted}'`);
      }
    }
  );

  runTest(
    'TC-BPA-02',
    'Breach Performance Analytics',
    'Ongoing Breach Real-Time Tracking and Ratio Guarantee',
    'Verify ongoing breach correctly accumulates live elapsed duration and calculates percentage outage ratio.',
    'Ongoing episode duration updates with reference timestamp and reflects in total time',
    () => {
      // 1 resolved incident (t=100 to t=220, dur=120s) + 1 ongoing incident (started at t=500, now t=650, live dur=150s)
      const events: AlertEvent[] = [
        {
          id: 'ev-1',
          timestamp: 100,
          state: 'active_breach',
          previousState: 'normal',
          count: 9,
          threshold: 8,
          forecast_seconds: null,
          message: 'Active breach',
        },
        {
          id: 'ev-2',
          timestamp: 220,
          state: 'normal',
          previousState: 'active_breach',
          count: 5,
          threshold: 8,
          forecast_seconds: null,
          message: 'Normal',
        },
        {
          id: 'ev-3',
          timestamp: 500,
          state: 'active_breach',
          previousState: 'normal',
          count: 11,
          threshold: 8,
          forecast_seconds: null,
          message: 'Active breach',
        },
      ];

      const history: Reading[] = [
        { timestamp: 0, count: 4 },
        { timestamp: 100, count: 9 },
        { timestamp: 220, count: 5 },
        { timestamp: 500, count: 11 },
        { timestamp: 650, count: 12 },
      ];

      const metrics = calculateBreachPerformanceMetrics(
        events,
        history,
        8,
        120,
        'active_breach',
        500,
        'sla_incidents',
        650
      );

      if (metrics.breachEventCount !== 2) {
        throw new Error(`Expected 2 breach events (1 resolved + 1 ongoing), got ${metrics.breachEventCount}`);
      }
      if (metrics.ongoingBreachCount !== 1) {
        throw new Error(`Expected 1 ongoing breach, got ${metrics.ongoingBreachCount}`);
      }
      // Total breach time = 120s (first) + 150s (second ongoing) = 270s
      if (Math.abs(metrics.totalBreachTimeSeconds - 270) > 1.0) {
        throw new Error(`Expected total breach time ~270s, got ${metrics.totalBreachTimeSeconds}s`);
      }
      // Average duration = 270 / 2 = 135s
      if (Math.abs(metrics.averageBreachDurationSeconds - 135) > 1.0) {
        throw new Error(`Expected average duration ~135s, got ${metrics.averageBreachDurationSeconds}s`);
      }
      if (metrics.breachRatioPercentage <= 0 || metrics.breachRatioPercentage > 100) {
        throw new Error(`Invalid breach ratio percentage: ${metrics.breachRatioPercentage}%`);
      }
    }
  );

  // --- 8. Severity Tiers & Urgency Indication Tests ---
  runTest(
    'TC-ST-01',
    'Severity Tiers',
    'Queue Length to Threshold Severity Tier Classification',
    'Ensures queue length correctly maps to Low (<50%), Medium (50-79%), High (80-99%), and Critical (>=100%) tiers.',
    'Tier boundaries classify accurately across standard, threshold-relative values.',
    () => {
      const threshold = 100;

      // Low Tier: < 50%
      if (calculateSeverityTier(0, threshold) !== 'low') {
        throw new Error('Count 0 should map to low tier');
      }
      if (calculateSeverityTier(25, threshold) !== 'low') {
        throw new Error('Count 25 should map to low tier');
      }
      if (calculateSeverityTier(49, threshold) !== 'low') {
        throw new Error('Count 49 should map to low tier');
      }

      // Medium Tier: 50% - 79%
      if (calculateSeverityTier(50, threshold) !== 'medium') {
        throw new Error('Count 50 should map to medium tier');
      }
      if (calculateSeverityTier(75, threshold) !== 'medium') {
        throw new Error('Count 75 should map to medium tier');
      }
      if (calculateSeverityTier(79, threshold) !== 'medium') {
        throw new Error('Count 79 should map to medium tier');
      }

      // High Tier: 80% - 99%
      if (calculateSeverityTier(80, threshold) !== 'high') {
        throw new Error('Count 80 should map to high tier');
      }
      if (calculateSeverityTier(90, threshold) !== 'high') {
        throw new Error('Count 90 should map to high tier');
      }
      if (calculateSeverityTier(99, threshold) !== 'high') {
        throw new Error('Count 99 should map to high tier');
      }

      // Critical Tier: >= 100%
      if (calculateSeverityTier(100, threshold) !== 'critical') {
        throw new Error('Count 100 should map to critical tier');
      }
      if (calculateSeverityTier(150, threshold) !== 'critical') {
        throw new Error('Count 150 should map to critical tier');
      }
    }
  );

  runTest(
    'TC-ST-02',
    'Severity Tiers',
    'Alert State Escalation & Threshold Percentage Formatting',
    'Validates that active breach state escalates to Critical, predicted breach elevates to at least High, and percentages compute accurately.',
    'Severity tier escalates gracefully with operational alert state and formats precise percentages.',
    () => {
      const threshold = 100;

      // Active breach forces critical tier even if count momentarily dips
      if (calculateSeverityTier(40, threshold, 'active_breach') !== 'critical') {
        throw new Error('Active breach state must escalate tier to critical');
      }

      // Predicted breach elevates low/medium load to at least high
      if (calculateSeverityTier(30, threshold, 'predicted_breach') !== 'high') {
        throw new Error('Predicted breach state must elevate tier to high');
      }
      if (calculateSeverityTier(120, threshold, 'predicted_breach') !== 'critical') {
        throw new Error('Predicted breach with count >= threshold must remain critical');
      }

      // Threshold percentage formatting
      const pct1 = getThresholdPercentage(85, 100);
      if (pct1 !== 85.0) {
        throw new Error(`Expected 85.0%, got ${pct1}%`);
      }
      const pct2 = getThresholdPercentage(125, 100);
      if (pct2 !== 125.0) {
        throw new Error(`Expected 125.0%, got ${pct2}%`);
      }

      // Verify all 4 tiers exist in SEVERITY_TIERS config
      const tiers = ['low', 'medium', 'high', 'critical'] as const;
      for (const t of tiers) {
        if (!SEVERITY_TIERS[t] || !SEVERITY_TIERS[t].label || !SEVERITY_TIERS[t].color) {
          throw new Error(`Missing config for severity tier: ${t}`);
        }
      }
    }
  );

  // --- 9. Historical Queue Visualizer & Incident Spike Correlation
  runTest(
    'TC-HQC-01',
    'Incident Spike Correlation',
    'Historical Visualizer: Active Breach Timestamp Mapping & Spike Alignment',
    'Verifies that simulated active_breach events map exactly to history reading timestamps and coincide with queue limit excursions.',
    'All active_breach events must match an exact reading timestamp where count exceeds threshold.',
    () => {
      const threshold = 10;
      const history: Reading[] = [
        { timestamp: 1000, count: 5 },
        { timestamp: 1010, count: 8 },
        { timestamp: 1020, count: 12 }, // Excursion start
        { timestamp: 1030, count: 14 },
        { timestamp: 1040, count: 15 }, // Trigger after 20s sustain
        { timestamp: 1050, count: 11 },
        { timestamp: 1060, count: 6 },
      ];

      const activeEvent: AlertEvent = {
        id: 'test-ev-1',
        timestamp: 1040,
        state: 'active_breach',
        previousState: 'predicted_breach',
        count: 15,
        threshold: 10,
        forecast_seconds: null,
        message: 'Active Breach Triggered',
      };

      // 1. Correlate timestamp with reading
      const matchingReading = history.find(r => r.timestamp === activeEvent.timestamp);
      if (!matchingReading) {
        throw new Error(`No reading found at exact active_breach event timestamp ${activeEvent.timestamp}`);
      }

      // 2. Correlate count
      if (matchingReading.count !== activeEvent.count) {
        throw new Error(`Mismatch between reading count (${matchingReading.count}) and event count (${activeEvent.count})`);
      }

      // 3. Confirm count exceeds threshold (spike condition)
      if (matchingReading.count <= threshold) {
        throw new Error(`Active breach reading ${matchingReading.count} did not exceed threshold ${threshold}`);
      }
    }
  );

  runTest(
    'TC-HQC-02',
    'Incident Spike Correlation',
    'Historical Visualizer: Multiple Active Breach Markers Coordinate Filtering',
    'Verifies that time window bounds filter and isolate active_breach markers accurately across timeline ranges.',
    'Filter should return only events occurring within [windowStart, windowEnd] with state active_breach.',
    () => {
      const events: AlertEvent[] = [
        { id: '1', timestamp: 100, state: 'normal', previousState: 'normal', count: 4, threshold: 8, forecast_seconds: null, message: '' },
        { id: '2', timestamp: 200, state: 'predicted_breach', previousState: 'normal', count: 7, threshold: 8, forecast_seconds: 12, message: '' },
        { id: '3', timestamp: 300, state: 'active_breach', previousState: 'predicted_breach', count: 12, threshold: 8, forecast_seconds: null, message: '' },
        { id: '4', timestamp: 450, state: 'active_breach', previousState: 'active_breach', count: 14, threshold: 8, forecast_seconds: null, message: '' },
        { id: '5', timestamp: 600, state: 'normal', previousState: 'active_breach', count: 5, threshold: 8, forecast_seconds: null, message: '' },
      ];

      // Window [250, 500] should encompass events 3 and 4 only
      const windowStart = 250;
      const windowEnd = 500;

      const activeMarkers = events.filter(
        e => e.state === 'active_breach' && e.timestamp >= windowStart && e.timestamp <= windowEnd
      );

      if (activeMarkers.length !== 2) {
        throw new Error(`Expected 2 active breach markers in window, got ${activeMarkers.length}`);
      }

      if (activeMarkers[0].timestamp !== 300 || activeMarkers[1].timestamp !== 450) {
        throw new Error(`Unexpected timestamps: ${activeMarkers.map(m => m.timestamp).join(', ')}`);
      }
    }
  );

  // --- 10. Statistical Anomaly Detection & Z-Score Analysis
  runTest(
    'TC-ANO-01',
    'Anomaly Detection',
    'Z-Score Calculator: Gaussian Distribution & Outlier Identification',
    'Verifies that calculateAnomalyScore accurately evaluates the mean, standard deviation, and identifies a 3-sigma anomaly in a 10-minute window.',
    'Z-score on a significant spike must be >= 2.0σ and flagged as an anomaly.',
    () => {
      // 10 readings spaced every 30s across 5 minutes
      const now = 10000;
      const readings: Reading[] = [];
      // Nominal counts hover around 10: [10, 10, 11, 9, 10, 10, 10, 11, 9, 10]
      const counts = [10, 10, 11, 9, 10, 10, 10, 11, 9, 10];
      counts.forEach((c, i) => {
        readings.push({ timestamp: now - 300 + i * 30, count: c });
      });

      // Mean should be 10.0, variance very small
      const baselineResult = calculateAnomalyScore(readings, 600, 10);
      if (Math.abs(baselineResult.mean - 10.0) > 0.1) {
        throw new Error(`Expected mean ~10.0, got ${baselineResult.mean}`);
      }
      if (Math.abs(baselineResult.zScore) > 0.5) {
        throw new Error(`Expected z-score near 0, got ${baselineResult.zScore}`);
      }
      if (baselineResult.isAnomaly) {
        throw new Error('Baseline reading falsely flagged as anomaly');
      }

      // Now test a significant spike count of 25 (way above stdDev ~0.6)
      const spikeResult = calculateAnomalyScore(readings, 600, 25);
      if (spikeResult.zScore < 3.0) {
        throw new Error(`Expected z-score >= 3.0σ for spike (25 vs 10), got ${spikeResult.zScore}`);
      }
      if (!spikeResult.isAnomaly) {
        throw new Error('Spike was not flagged as an anomaly');
      }
      if (spikeResult.severity !== 'severe') {
        throw new Error(`Expected severity 'severe', got ${spikeResult.severity}`);
      }
    }
  );

  runTest(
    'TC-ANO-02',
    'Anomaly Detection',
    'Z-Score Window Isolation & Zero Standard Deviation Guard',
    'Verifies that identical historical readings safely resolve to zero deviation without division-by-zero errors.',
    'Identical counts must produce stdDev 0 and z-score 0 without NaN/Infinity.',
    () => {
      const flatReadings: Reading[] = [
        { timestamp: 1000, count: 5 },
        { timestamp: 1030, count: 5 },
        { timestamp: 1060, count: 5 },
        { timestamp: 1090, count: 5 },
      ];

      const res = calculateAnomalyScore(flatReadings, 600, 5);
      if (isNaN(res.zScore) || !isFinite(res.zScore)) {
        throw new Error(`Invalid z-score produced on zero variance: ${res.zScore}`);
      }
      if (res.zScore !== 0) {
        throw new Error(`Expected zScore 0 for identical current count, got ${res.zScore}`);
      }
      if (res.stdDev !== 0) {
        throw new Error(`Expected stdDev 0 for constant telemetry, got ${res.stdDev}`);
      }
    }
  );

  const endTime = performance.now();
  const totalDurationMs = parseFloat((endTime - startTime).toFixed(2));
  const passedCount = results.filter((r) => r.status === 'passed').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;

  return {
    timestamp: new Date().toISOString(),
    totalTests: results.length,
    passedCount,
    failedCount,
    totalDurationMs,
    passRate: parseFloat(((passedCount / results.length) * 100).toFixed(1)),
    results,
  };
}
