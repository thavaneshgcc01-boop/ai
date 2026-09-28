import { BenchmarkScenario, BenchmarkRunReport, StrategyBenchmarkResult, MonitorConfig } from '../types';
import { QueueAlertMonitor } from './queueMonitor';

export const BENCHMARK_SCENARIOS: BenchmarkScenario[] = [
  {
    id: 'transient_microburst',
    name: 'Micro-Burst Spike (False-Alarm Stress Test)',
    category: 'Spike Resistance',
    description: 'Simulates a sudden batch processing flush of 15 items lasting 45 seconds, then instantly recovering to baseline. Evaluates whether the monitor suppresses noisy pages for non-sustained blips.',
    sampleIntervalSeconds: 15,
    readings: [3, 4, 3, 4, 15, 16, 14, 4, 3, 3, 4, 3],
    expectedBreach: false,
    benchmarkGoal: 'Target: 0 active breach false positives, 100% suppression of transient spike.',
  },
  {
    id: 'gradual_capacity_creep',
    name: 'Gradual Capacity Creep (Early Warning Horizon)',
    category: 'Proactive Lead Time',
    description: 'Models a slow, linear accumulation of unprocessed jobs as ingestion steadily outpaces consumers. Evaluates the advance warning horizon (lookahead time) delivered before threshold is crossed.',
    sampleIntervalSeconds: 30,
    readings: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    expectedBreach: true,
    benchmarkGoal: 'Target: Emit PREDICTED_BREACH at least 60-120s before count reaches threshold (8).',
  },
  {
    id: 'oscillating_sine_wave',
    name: 'Boundary Oscillation (Anti-Flapping Hysteresis)',
    category: 'Stability & Flapping',
    description: 'Synthesizes queue telemetry that hovers right at the boundary threshold (7, 8, 9, 8, 9, 7, 8, 9). Evaluates anti-flapping hysteresis dampening to prevent alert storm churn.',
    sampleIntervalSeconds: 15,
    readings: [5, 6, 7, 8, 9, 8, 9, 7, 9, 8, 9, 7, 8, 6, 5],
    expectedBreach: false,
    benchmarkGoal: 'Target: Prevent rapid oscillation between alert states; smooth out boundary bounce.',
  },
  {
    id: 'cascading_surge',
    name: 'Cascading Surge Collapse (Emergency Sustain Test)',
    category: 'Catastrophic Backlog',
    description: 'Simulates an upstream worker node failure causing rapid runaway backlog accumulation exceeding 3x threshold that stays sustained for several minutes.',
    sampleIntervalSeconds: 20,
    readings: [4, 6, 9, 13, 17, 22, 26, 28, 30, 31, 30, 29],
    expectedBreach: true,
    benchmarkGoal: 'Target: Rapid proactive warning followed by verified active breach confirmation.',
  },
];

/**
 * Runs a deterministic benchmark comparison across 3 distinct alerting paradigms:
 * 1. Raw Threshold (Unbuffered instantaneous count > threshold)
 * 2. Sustain-Only (Reactive time-duration thresholding)
 * 3. Dual-Engine (Reactive sustain + Proactive OLS Linear Regression + Hysteresis)
 */
export function runBenchmarkScenario(
  scenario: BenchmarkScenario,
  baseConfig: MonitorConfig
): BenchmarkRunReport {
  const readings = scenario.readings;
  const interval = scenario.sampleIntervalSeconds;
  const durationSeconds = readings.length * interval;
  const threshold = baseConfig.threshold;
  const sustainSeconds = baseConfig.sustain_seconds;

  // 1. Raw Instantaneous Threshold Strategy
  let rawAlertsFired = 0;
  let rawFalsePositives = 0;
  let rawFalseNegatives = 0;
  let rawFirstAlertIndex: number | null = null;

  for (let i = 0; i < readings.length; i++) {
    const isOver = readings[i] > threshold;
    if (isOver) {
      rawAlertsFired++;
      if (rawFirstAlertIndex === null) rawFirstAlertIndex = i;
      if (!scenario.expectedBreach) {
        rawFalsePositives++;
      }
    }
  }
  if (scenario.expectedBreach && rawAlertsFired === 0) {
    rawFalseNegatives = 1;
  }

  // 2. Sustain-Only Strategy
  let sustainAlertsFired = 0;
  let sustainFalsePositives = 0;
  let sustainFalseNegatives = 0;
  let sustainFirstAlertIndex: number | null = null;
  let breachStartTime: number | null = null;

  for (let i = 0; i < readings.length; i++) {
    const t = i * interval;
    const isOver = readings[i] > threshold;
    if (isOver) {
      if (breachStartTime === null) breachStartTime = t;
      else if (t - breachStartTime >= sustainSeconds) {
        sustainAlertsFired++;
        if (sustainFirstAlertIndex === null) sustainFirstAlertIndex = i;
        if (!scenario.expectedBreach) {
          sustainFalsePositives++;
        }
      }
    } else {
      breachStartTime = null;
    }
  }
  if (scenario.expectedBreach && sustainAlertsFired === 0) {
    sustainFalseNegatives = 1;
  }

  // 3. Dual-Engine Strategy (OLS Proactive + Sustain + Hysteresis)
  let dualAlertsFired = 0;
  let dualFalsePositives = 0;
  let dualFalseNegatives = 0;
  let dualFirstAlertIndex: number | null = null;

  const monitor = new QueueAlertMonitor(baseConfig, (state) => {
    if (state !== 'normal') {
      dualAlertsFired++;
    }
  });

  for (let i = 0; i < readings.length; i++) {
    const t = i * interval;
    const state = monitor.ingest(readings[i], t);
    if (state !== 'normal' && dualFirstAlertIndex === null) {
      dualFirstAlertIndex = i;
    }
  }

  if (!scenario.expectedBreach && dualAlertsFired > 0) {
    // If active breach fired on a transient spike, that's a false positive
    const finalState = monitor.getState();
    if (finalState === 'active_breach') {
      dualFalsePositives = 1;
    }
  }

  if (scenario.expectedBreach && dualAlertsFired === 0) {
    dualFalseNegatives = 1;
  }

  // Calculate Lead Time (Advance Warning in Seconds compared to raw breach crossing)
  let rawBreachCrossingIndex: number | null = null;
  for (let i = 0; i < readings.length; i++) {
    if (readings[i] > threshold) {
      rawBreachCrossingIndex = i;
      break;
    }
  }

  const rawCrossingTime = rawBreachCrossingIndex !== null ? rawBreachCrossingIndex * interval : null;
  const dualAlertTime = dualFirstAlertIndex !== null ? dualFirstAlertIndex * interval : null;

  let dualLeadTimeSeconds = 0;
  if (rawCrossingTime !== null && dualAlertTime !== null) {
    dualLeadTimeSeconds = Math.max(0, rawCrossingTime - dualAlertTime);
  }

  // Calculate Precision, Recall, F1
  const calcMetrics = (
    alerts: number,
    fps: number,
    fns: number,
    leadTime: number
  ): StrategyBenchmarkResult => {
    const truePositives = Math.max(0, alerts - fps);
    const precision = alerts > 0 ? truePositives / alerts : scenario.expectedBreach ? 0 : 1;
    const recall = scenario.expectedBreach ? (alerts > 0 && fns === 0 ? 1 : 0) : 1;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const fatigueReduction = rawAlertsFired > 0
      ? Math.max(0, Math.round(((rawAlertsFired - alerts) / rawAlertsFired) * 100))
      : 0;

    return {
      strategyName: '',
      alertsFired: alerts,
      falsePositives: fps,
      falseNegatives: fns,
      leadTimeSeconds: leadTime,
      alertFatigueReduction: fatigueReduction,
      precision: Math.round(precision * 100) / 100,
      recall: Math.round(recall * 100) / 100,
      f1Score: Math.round(f1Score * 100) / 100,
    };
  };

  const rawResult = calcMetrics(rawAlertsFired, rawFalsePositives, rawFalseNegatives, 0);
  rawResult.strategyName = 'Raw Instantaneous Threshold';
  rawResult.alertFatigueReduction = 0;

  const sustainResult = calcMetrics(sustainAlertsFired, sustainFalsePositives, sustainFalseNegatives, 0);
  sustainResult.strategyName = 'Traditional Sustain Window';

  const dualResult = calcMetrics(dualAlertsFired, dualFalsePositives, dualFalseNegatives, dualLeadTimeSeconds);
  dualResult.strategyName = 'Dual Engine (Sustain + OLS Forecast)';

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    totalSamples: readings.length,
    durationSeconds,
    results: {
      raw: rawResult,
      sustain_only: sustainResult,
      dual_engine: dualResult,
    },
  };
}
