import { Reading } from '../types';

export type AnomalySeverity = 'normal' | 'slight' | 'moderate' | 'severe';

export interface AnomalyScoreResult {
  zScore: number;
  mean: number;
  stdDev: number;
  currentCount: number;
  sampleCount: number;
  windowDurationSeconds: number;
  severity: AnomalySeverity;
  isAnomaly: boolean;
  explanation: string;
  pRoughPercentile: number;
  samples: Reading[];
}

/**
 * Calculates a z-score anomaly metric on queue telemetry data over a given window
 * (defaults to last 10 minutes = 600 seconds).
 *
 * Z = (x - mean) / stdDev
 *
 * @param readings Array of historical readings
 * @param windowSeconds Duration of observation window in seconds (default: 600s = 10 min)
 * @param currentReadingOverride Optional current count or reading to test against window
 * @param thresholdZScore Absolute z-score threshold for anomaly flag (default: 2.0 = ~95% two-tailed)
 */
export function calculateAnomalyScore(
  readings: Reading[],
  windowSeconds: number = 600,
  currentReadingOverride?: number,
  thresholdZScore: number = 2.0
): AnomalyScoreResult {
  if (!readings || readings.length === 0) {
    const current = currentReadingOverride ?? 0;
    return {
      zScore: 0,
      mean: current,
      stdDev: 0,
      currentCount: current,
      sampleCount: 0,
      windowDurationSeconds: windowSeconds,
      severity: 'normal',
      isAnomaly: false,
      explanation: 'Insufficient telemetry data to compute statistical distribution.',
      pRoughPercentile: 50,
      samples: [],
    };
  }

  // Sort readings chronologically
  const sorted = [...readings].sort((a, b) => a.timestamp - b.timestamp);
  const latestTimestamp = sorted[sorted.length - 1].timestamp;
  const windowStart = latestTimestamp - windowSeconds;

  // Filter readings within the last `windowSeconds`
  const windowSamples = sorted.filter(r => r.timestamp >= windowStart);
  const effectiveSamples = windowSamples.length > 0 ? windowSamples : sorted.slice(-10);

  const sampleCount = effectiveSamples.length;
  const sum = effectiveSamples.reduce((acc, r) => acc + r.count, 0);
  const mean = sum / sampleCount;

  // Population variance and standard deviation
  const variance = effectiveSamples.reduce((acc, r) => acc + Math.pow(r.count - mean, 2), 0) / sampleCount;
  const stdDev = Math.sqrt(variance);

  // Latest observation
  const currentCount = currentReadingOverride !== undefined
    ? currentReadingOverride
    : sorted[sorted.length - 1].count;

  // Compute z-score
  let zScore = 0;
  if (stdDev > 0.0001) {
    zScore = (currentCount - mean) / stdDev;
  } else {
    // If standard deviation is 0, any deviation from identical readings is infinite,
    // but if identical, z-score is 0.
    if (Math.abs(currentCount - mean) < 0.001) {
      zScore = 0;
    } else {
      zScore = currentCount > mean ? 3.0 : -3.0;
    }
  }

  // Round to 2 decimal places
  const roundedZ = Math.round(zScore * 100) / 100;
  const absZ = Math.abs(roundedZ);

  // Categorize statistical anomaly severity
  let severity: AnomalySeverity = 'normal';
  if (absZ >= 3.0) {
    severity = 'severe'; // > 99.7% 3-sigma event
  } else if (absZ >= 2.0) {
    severity = 'moderate'; // > 95% 2-sigma event
  } else if (absZ >= 1.0) {
    severity = 'slight'; // > 68% 1-sigma variation
  } else {
    severity = 'normal';
  }

  const isAnomaly = absZ >= thresholdZScore;

  // Approximate normal distribution percentile
  // Approximation for cumulative distribution function:
  const pPercentile = Math.round(approximateNormalCDF(roundedZ) * 1000) / 10;

  // Generate plain English explanation
  let explanation = '';
  if (sampleCount < 3) {
    explanation = 'Calibrating baseline — insufficient samples within 10m window.';
  } else if (absZ < 1.0) {
    explanation = `Nominal operation: current count (${currentCount}) is within ±1.0σ standard deviations of 10m baseline (${mean.toFixed(1)}).`;
  } else if (roundedZ >= 2.0) {
    explanation = `Statistical outlier: queue is +${roundedZ.toFixed(1)}σ above 10m average (${mean.toFixed(1)} ± ${stdDev.toFixed(1)}). Upper tail anomaly.`;
  } else if (roundedZ <= -2.0) {
    explanation = `Unusually low queue: count is ${roundedZ.toFixed(1)}σ below 10m baseline (${mean.toFixed(1)} ± ${stdDev.toFixed(1)}). Lower tail outlier.`;
  } else if (roundedZ > 0) {
    explanation = `Mildly elevated: count is +${roundedZ.toFixed(1)}σ above 10m rolling mean (${mean.toFixed(1)}).`;
  } else {
    explanation = `Mildly depressed: count is ${roundedZ.toFixed(1)}σ below 10m rolling mean (${mean.toFixed(1)}).`;
  }

  return {
    zScore: roundedZ,
    mean: Math.round(mean * 10) / 10,
    stdDev: Math.round(stdDev * 10) / 10,
    currentCount,
    sampleCount,
    windowDurationSeconds: windowSeconds,
    severity,
    isAnomaly,
    explanation,
    pRoughPercentile: pPercentile,
    samples: effectiveSamples,
  };
}

/**
 * Standard normal cumulative distribution function approximation (Abramowitz & Stegun formula)
 */
function approximateNormalCDF(z: number): number {
  const b1 = 0.319381530;
  const b2 = -0.356563782;
  const b3 = 1.781477937;
  const b4 = -1.821255978;
  const b5 = 1.330274429;
  const p = 0.2316419;
  const c2 = 0.3989422804014327; // 1 / sqrt(2*PI)

  if (z >= 6.0) return 1.0;
  if (z <= -6.0) return 0.0;

  const absZ = Math.abs(z);
  const t = 1.0 / (1.0 + p * absZ);
  const b = c2 * Math.exp((-z * z) / 2.0);
  const n = ((((b5 * t + b4) * t + b3) * t + b2) * t + b1) * t;
  const cdf = 1.0 - b * n;

  return z < 0 ? 1.0 - cdf : cdf;
}
