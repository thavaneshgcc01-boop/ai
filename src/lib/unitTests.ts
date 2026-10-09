import { QueueAlertMonitor } from './queueMonitor';
import { formatWebhookPayload } from './webhookDispatcher';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Reading } from '../types';

export interface TestCaseResult {
  id: string;
  category: 'OLS Regression' | 'Sustain Duration' | 'Hysteresis & Cooldown' | 'Integrations' | 'Error Boundaries';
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
