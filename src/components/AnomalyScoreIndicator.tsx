import React, { useState, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Gauge,
  Sliders,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Info,
} from 'lucide-react';
import { Reading } from '../types';
import { calculateAnomalyScore, AnomalySeverity } from '../lib/anomaly';

interface AnomalyScoreIndicatorProps {
  fullHistory: Reading[];
  threshold: number;
  className?: string;
  windowMinutes?: number;
}

export const AnomalyScoreIndicator: React.FC<AnomalyScoreIndicatorProps> = ({
  fullHistory,
  threshold,
  className = '',
  windowMinutes = 10,
}) => {
  const [anomalyThresholdZ, setAnomalyThresholdZ] = useState<number>(2.0);
  const [showFormulaDetails, setShowFormulaDetails] = useState<boolean>(false);
  const [selectedWindow, setSelectedWindow] = useState<number>(windowMinutes);

  const windowSeconds = selectedWindow * 60;

  // Compute Anomaly Score using z-score on the last 10 minutes
  const anomalyResult = useMemo(() => {
    return calculateAnomalyScore(fullHistory, windowSeconds, undefined, anomalyThresholdZ);
  }, [fullHistory, windowSeconds, anomalyThresholdZ]);

  const {
    zScore,
    mean,
    stdDev,
    currentCount,
    sampleCount,
    severity,
    isAnomaly,
    explanation,
    pRoughPercentile,
  } = anomalyResult;

  // Determine visual color scheme based on severity and anomaly state
  const visualTheme = useMemo(() => {
    if (severity === 'severe') {
      return {
        badgeBg: 'bg-rose-500/15',
        badgeBorder: 'border-rose-500/35',
        badgeText: 'text-rose-400',
        cardBorder: 'border-rose-500/40',
        scoreColor: 'text-rose-400',
        barColor: 'bg-rose-500',
        statusLabel: 'Severe Anomaly (>3.0σ)',
        glow: 'shadow-rose-950/40',
      };
    }
    if (severity === 'moderate') {
      return {
        badgeBg: 'bg-amber-500/15',
        badgeBorder: 'border-amber-500/35',
        badgeText: 'text-amber-400',
        cardBorder: 'border-amber-500/30',
        scoreColor: 'text-amber-400',
        barColor: 'bg-amber-500',
        statusLabel: 'Moderate Outlier (≥2.0σ)',
        glow: 'shadow-amber-950/30',
      };
    }
    if (severity === 'slight') {
      return {
        badgeBg: 'bg-sky-500/15',
        badgeBorder: 'border-sky-500/30',
        badgeText: 'text-sky-400',
        cardBorder: 'border-slate-800',
        scoreColor: 'text-sky-300',
        barColor: 'bg-sky-500',
        statusLabel: 'Slight Variation (≥1.0σ)',
        glow: '',
      };
    }
    return {
      badgeBg: 'bg-emerald-500/15',
      badgeBorder: 'border-emerald-500/30',
      badgeText: 'text-emerald-400',
      cardBorder: 'border-slate-800',
      scoreColor: 'text-emerald-400',
      barColor: 'bg-emerald-500',
      statusLabel: 'Statistical Normal (<1.0σ)',
      glow: '',
    };
  }, [severity]);

  // Normalized gauge position (-3σ to +3σ clamped between 0% and 100%)
  const gaugePercent = useMemo(() => {
    const clampedZ = Math.max(-3.5, Math.min(3.5, zScore));
    // map -3.5 -> 0%, 0 -> 50%, +3.5 -> 100%
    return Math.round(((clampedZ + 3.5) / 7.0) * 100);
  }, [zScore]);

  return (
    <div
      id="anomaly-score-indicator-card"
      className={`rounded-2xl border ${visualTheme.cardBorder} bg-slate-900/80 backdrop-blur-md shadow-xl p-4 sm:p-5 transition-all relative overflow-hidden flex flex-col justify-between ${className}`}
    >
      {/* Decorative top accent glow */}
      <div
        className={`absolute top-0 left-0 right-0 h-1 transition-colors ${
          isAnomaly
            ? 'bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600'
            : 'bg-gradient-to-r from-teal-500 via-indigo-500 to-sky-500'
        }`}
      />

      <div>
        {/* Card Header & Badges */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg ${
                isAnomaly
                  ? 'bg-rose-500/20 border border-rose-500/30 text-rose-400'
                  : 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-400'
              } flex items-center justify-center shrink-0 shadow-inner`}
            >
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-100 tracking-tight flex items-center gap-2">
                  Anomaly Score
                  <span className="text-[11px] font-mono font-normal text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
                    Z-Score (10m)
                  </span>
                </h2>
                {isAnomaly && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
                    <AlertTriangle className="w-3 h-3 text-rose-400" />
                    Anomaly Flagged
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                10-minute rolling Gaussian z-score quantifying statistical deviations from recent baseline
              </p>
            </div>
          </div>

          {/* Window Duration Controls */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px] font-mono">
              <span className="text-slate-400 px-1.5">Window:</span>
              {[5, 10, 15].map((mins) => (
                <button
                  key={mins}
                  onClick={() => setSelectedWindow(mins)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    selectedWindow === mins
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Primary Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          {/* 1. Main Z-Score Metric */}
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
              <span>Standard Deviation Z-Score</span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${visualTheme.badgeBg} ${visualTheme.badgeBorder} ${visualTheme.badgeText}`}>
                {zScore > 0 ? `+${zScore.toFixed(2)}σ` : `${zScore.toFixed(2)}σ`}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className={`text-2xl sm:text-3xl font-mono font-bold ${visualTheme.scoreColor}`}>
                {zScore > 0 ? `+${zScore.toFixed(2)}` : zScore.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500 font-mono">σ</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1 truncate">
              {visualTheme.statusLabel}
            </div>
          </div>

          {/* 2. 10m Rolling Mean (μ) */}
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-medium">10m Rolling Mean (μ)</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-bold text-slate-200">
                {mean.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500">items</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
              <span>Limit: <strong className="text-slate-300 font-mono">{threshold}</strong></span>
              <span className="text-slate-600">•</span>
              <span>Headroom: <strong className="text-slate-300 font-mono">{Math.max(0, threshold - mean).toFixed(1)}</strong></span>
            </div>
          </div>

          {/* 3. Rolling Std Deviation (σ) */}
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-medium">Volatility Spread (σ)</div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-bold text-indigo-300">
                ±{stdDev.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500">items</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1 truncate">
              Dispersion across {sampleCount} samples
            </div>
          </div>

          {/* 4. Empirical Percentile & Direction */}
          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-medium flex items-center justify-between">
              <span>Distribution Rank</span>
              {zScore >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-sky-400" />
              )}
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-mono font-bold text-white">
                {pRoughPercentile}%
              </span>
              <span className="text-xs text-slate-500">tile</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1 truncate">
              {zScore >= 2.0
                ? 'Top 2.5% tail outlier'
                : zScore <= -2.0
                ? 'Bottom 2.5% tail outlier'
                : 'Central 95% bell curve'}
            </div>
          </div>
        </div>

        {/* Statistical Spectrum Meter (-3σ to +3σ) */}
        <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 mb-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-indigo-400" />
              Deviation Spectrum Indicator
            </span>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400">Current Queue: <strong className="text-white font-bold">{currentCount}</strong></span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400">Delta vs Mean: <strong className={zScore >= 0 ? 'text-amber-300' : 'text-sky-300'}>
                {zScore >= 0 ? `+${(currentCount - mean).toFixed(1)}` : (currentCount - mean).toFixed(1)}
              </strong></span>
            </div>
          </div>

          {/* Horizontal Gauge Bar */}
          <div className="relative pt-4 pb-2">
            {/* Background Spectrum Bar */}
            <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden flex">
              <div className="w-[14%] bg-sky-600/70" title="< -2σ: Depressed queue" />
              <div className="w-[14%] bg-sky-500/40" title="-2σ to -1σ: Below normal" />
              <div className="w-[44%] bg-emerald-500/60" title="-1σ to +1σ: Normal zone" />
              <div className="w-[14%] bg-amber-500/70" title="+1σ to +2σ: Elevated" />
              <div className="w-[14%] bg-rose-500" title="> +2σ: Anomaly zone" />
            </div>

            {/* Threshold Pin Indicators (-2σ, μ, +2σ) */}
            <div className="absolute top-1 left-[14%] w-0.5 h-6 bg-slate-600 -translate-x-1/2 pointer-events-none" />
            <div className="absolute top-1 left-[50%] w-0.5 h-6 bg-slate-400 -translate-x-1/2 pointer-events-none" />
            <div className="absolute top-1 left-[86%] w-0.5 h-6 bg-slate-600 -translate-x-1/2 pointer-events-none" />

            {/* Current Position Pointer Needle */}
            <div
              className="absolute top-0 transition-all duration-300 pointer-events-none"
              style={{ left: `${Math.max(2, Math.min(98, gaugePercent))}%` }}
            >
              <div className="relative -left-2.5 flex flex-col items-center">
                <span className={`text-[10px] font-mono font-bold px-1 rounded ${visualTheme.badgeBg} ${visualTheme.badgeBorder} ${visualTheme.scoreColor} border shadow`}>
                  {zScore > 0 ? `+${zScore.toFixed(1)}σ` : `${zScore.toFixed(1)}σ`}
                </span>
                <div className={`w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[5px] ${isAnomaly ? 'border-t-rose-400' : 'border-t-indigo-400'} mt-0.5`} />
              </div>
            </div>
          </div>

          {/* Scale Labels */}
          <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 px-1 pt-1">
            <span>-3σ (depressed)</span>
            <span>-2σ</span>
            <span className="text-slate-400 font-semibold">μ (mean)</span>
            <span>+2σ (anomaly)</span>
            <span>+3σ (outlier)</span>
          </div>
        </div>

        {/* Plain English Insight Banner */}
        <div className={`p-3 rounded-xl border ${visualTheme.cardBorder} ${visualTheme.badgeBg} text-xs flex items-start gap-2.5 mb-2`}>
          <div className="mt-0.5 shrink-0">
            {isAnomaly ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
          </div>
          <div className="flex-1">
            <span className={`font-semibold ${visualTheme.badgeText} mr-1`}>
              {isAnomaly ? 'Statistical Alert:' : 'System Baseline Status:'}
            </span>
            <span className="text-slate-300 leading-relaxed font-sans">
              {explanation}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Mathematical Formula & Explanation */}
      <div className="pt-2 border-t border-slate-800/80">
        <button
          onClick={() => setShowFormulaDetails(!showFormulaDetails)}
          className="w-full flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 transition-colors py-1"
        >
          <span className="flex items-center gap-1.5 font-mono text-[11px]">
            <Info className="w-3.5 h-3.5 text-indigo-400" />
            Formula Reference: Z = (x - μ) / σ
          </span>
          <span className="flex items-center gap-1 text-[11px]">
            {showFormulaDetails ? (
              <>
                <span>Hide Math</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>Show Math</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </span>
        </button>

        {showFormulaDetails && (
          <div className="mt-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2 font-mono">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400">Sample Count (N): </span>
                <strong className="text-white">{sampleCount} readings</strong>
              </div>
              <div>
                <span className="text-slate-400">Window Range: </span>
                <strong className="text-white">Last {selectedWindow} minutes</strong>
              </div>
              <div>
                <span className="text-slate-400">Mean μ = ∑x / N: </span>
                <strong className="text-indigo-300">{mean.toFixed(2)}</strong>
              </div>
              <div>
                <span className="text-slate-400">Std Dev σ = √(∑(x-μ)²/N): </span>
                <strong className="text-indigo-300">{stdDev.toFixed(2)}</strong>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-sans">
              A z-score of <strong className="text-white">±2.0σ</strong> implies that the current queue count is in the 95th percentile of expected fluctuations, providing an early warning ahead of static threshold breach.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
