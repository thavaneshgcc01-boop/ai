import React, { useState, useMemo } from 'react';
import {
  Clock,
  Timer,
  AlertOctagon,
  TrendingDown,
  TrendingUp,
  Minus,
  Activity,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  SlidersHorizontal,
  Flame,
  ArrowUpRight,
  ExternalLink,
} from 'lucide-react';
import { AlertEvent, AlertState, Reading } from '../types';
import {
  calculateBreachPerformanceMetrics,
  formatDurationCompact,
  formatEpisodeTime,
  BreachCalculationMode,
} from '../lib/breachAnalytics';

interface BreachPerformanceSummaryCardProps {
  events: AlertEvent[];
  fullHistory: Reading[];
  threshold: number;
  sustainSeconds: number;
  currentState: AlertState;
  breachStart: number | null;
  className?: string;
}

export const BreachPerformanceSummaryCard: React.FC<BreachPerformanceSummaryCardProps> = ({
  events,
  fullHistory,
  threshold,
  sustainSeconds,
  currentState,
  breachStart,
  className = '',
}) => {
  const [calculationMode, setCalculationMode] = useState<BreachCalculationMode>('sla_incidents');
  const [isDrilldownExpanded, setIsDrilldownExpanded] = useState<boolean>(false);
  const [showInsightsDetails, setShowInsightsDetails] = useState<boolean>(true);

  // Derive metrics
  const metrics = useMemo(() => {
    return calculateBreachPerformanceMetrics(
      events,
      fullHistory,
      threshold,
      sustainSeconds,
      currentState,
      breachStart,
      calculationMode
    );
  }, [events, fullHistory, threshold, sustainSeconds, currentState, breachStart, calculationMode]);

  // Current reading time
  const currentTs = fullHistory.length > 0 ? fullHistory[fullHistory.length - 1].timestamp : Date.now() / 1000;
  const liveBreachDuration = currentState === 'active_breach' && breachStart !== null
    ? Math.max(0, currentTs - breachStart)
    : 0;

  // Trend badge rendering
  const renderTrendBadge = () => {
    switch (metrics.breachDurationTrend) {
      case 'shortening':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
            Improving (Shorter Breaches)
          </span>
        );
      case 'lengthening':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
            Degrading (Longer Breaches)
          </span>
        );
      case 'stable':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <Minus className="w-3.5 h-3.5 text-sky-400" />
            Stable Duration
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
            Baseline Calibrating
          </span>
        );
    }
  };

  // Availability / Health Assessment
  const availabilityPct = Math.max(0, Math.min(100, 100 - metrics.breachRatioPercentage));

  return (
    <div
      id="breach-performance-summary-card"
      className={`rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-md shadow-xl p-4 sm:p-5 transition-all relative overflow-hidden ${className}`}
    >
      {/* Decorative top accent glow */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-500 opacity-80" />

      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 shadow-inner">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-100 tracking-tight flex items-center gap-2">
                Breach Performance & Incident Analytics
              </h2>
              {currentState === 'active_breach' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  Live Breach Ongoing
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Total accumulated breach time and incident duration metrics across monitoring lifecycle
            </p>
          </div>
        </div>

        {/* Calculation Mode Toggle & Incident Count */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="bg-slate-950/70 p-0.5 rounded-lg border border-slate-800 flex text-xs">
            <button
              onClick={() => setCalculationMode('sla_incidents')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                calculationMode === 'sla_incidents'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Official SLA incidents that satisfied the sustain duration threshold"
            >
              SLA Incidents ({metrics.mode === 'sla_incidents' ? metrics.breachEventCount : '—'})
            </button>
            <button
              onClick={() => setCalculationMode('all_exceedances')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                calculationMode === 'all_exceedances'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="All contiguous excursions above capacity threshold regardless of sustain duration"
            >
              All Over-Threshold ({metrics.mode === 'all_exceedances' ? metrics.breachEventCount : '—'})
            </button>
          </div>

          <button
            onClick={() => setIsDrilldownExpanded(prev => !prev)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
            title="Inspect individual breach event episodes"
          >
            <span>Drilldown</span>
            {isDrilldownExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-4">
        {/* Card 1: Total Accumulated Breach Time */}
        <div className="bg-slate-950/60 rounded-xl p-3.5 sm:p-4 border border-rose-500/20 shadow-sm relative group hover:border-rose-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-rose-400" />
              Total Accumulated Breach Time
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
              {metrics.breachRatioPercentage.toFixed(1)}% outage
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
              {formatDurationCompact(metrics.totalBreachTimeSeconds)}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              ({Math.round(metrics.totalBreachTimeSeconds)}s total)
            </span>
          </div>

          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>Queue SLA Health</span>
              <span className="font-mono text-slate-300">{availabilityPct.toFixed(1)}% in-spec</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-rose-500 transition-all duration-500"
                style={{ width: `${Math.min(100, metrics.breachRatioPercentage)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 2: Average Duration of Each Breach Event */}
        <div className="bg-slate-950/60 rounded-xl p-3.5 sm:p-4 border border-amber-500/20 shadow-sm relative group hover:border-amber-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              Avg Breach Event Duration
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
              {metrics.breachEventCount > 0 ? `${metrics.breachEventCount} events` : '0 events'}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
              {formatDurationCompact(metrics.averageBreachDurationSeconds)}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              / incident
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
            <span>Duration Range:</span>
            <span className="font-mono text-slate-300">
              {metrics.breachEventCount > 0
                ? `${formatDurationCompact(metrics.shortestBreachSeconds)} – ${formatDurationCompact(metrics.longestBreachSeconds)}`
                : 'N/A'}
            </span>
          </div>
        </div>

        {/* Card 3: Total Breach Events & Status */}
        <div className="bg-slate-950/60 rounded-xl p-3.5 sm:p-4 border border-indigo-500/20 shadow-sm relative group hover:border-indigo-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium flex items-center gap-1.5">
              <AlertOctagon className="w-3.5 h-3.5 text-indigo-400" />
              Breach Incident Count
            </span>
            {renderTrendBadge()}
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
              {metrics.breachEventCount}
            </span>
            <span className="text-xs text-slate-400">
              total incidents
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
            <span>Resolution Breakdown:</span>
            <span className="font-mono text-slate-300">
              <span className="text-emerald-400">{metrics.completedBreachCount} resolved</span>
              {metrics.ongoingBreachCount > 0 && (
                <span className="text-rose-400 font-semibold ml-1.5">• {metrics.ongoingBreachCount} open</span>
              )}
            </span>
          </div>
        </div>

        {/* Card 4: MTBF & Recovery Stability */}
        <div className="bg-slate-950/60 rounded-xl p-3.5 sm:p-4 border border-cyan-500/20 shadow-sm relative group hover:border-cyan-500/40 transition-colors">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              Mean Time Between Breaches
            </span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
              MTBF Cadence
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
              {metrics.meanTimeBetweenBreachesSeconds !== null
                ? formatDurationCompact(metrics.meanTimeBetweenBreachesSeconds)
                : (metrics.breachEventCount <= 1 ? 'High Stability' : 'N/A')}
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
            <span>Sustain Hold Target:</span>
            <span className="font-mono text-cyan-300 font-semibold">
              {sustainSeconds}s required
            </span>
          </div>
        </div>
      </div>

      {/* Live Incident Status Banner if Currently In Breach */}
      {currentState === 'active_breach' && liveBreachDuration > 0 && (
        <div className="mb-4 p-3 rounded-xl bg-gradient-to-r from-rose-950/70 via-rose-900/40 to-slate-900/60 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-300 shrink-0">
              <AlertOctagon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-rose-200">
                Current Incident Accumulating In Real-Time:
              </p>
              <p className="text-xs text-rose-300/80">
                Active breach has been ongoing for{' '}
                <span className="font-mono font-bold text-white">
                  {formatDurationCompact(liveBreachDuration)}
                </span>{' '}
                ({Math.round(liveBreachDuration)}s). Every tick is factored into the accumulated breach metric.
              </p>
            </div>
          </div>
          <div className="text-right font-mono text-sm font-bold text-rose-200 bg-rose-950/60 px-3 py-1 rounded-lg border border-rose-800">
            +{Math.round(liveBreachDuration)}s active
          </div>
        </div>
      )}

      {/* Analytical Insights & Recommendations Row */}
      {showInsightsDetails && (
        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs text-slate-300 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-100">Performance Assessment: </span>
              {metrics.breachEventCount === 0 ? (
                <span>Queue is operating cleanly with 100% capacity SLA adherence and 0 breach incidents recorded.</span>
              ) : (
                <span>
                  The queue experienced <strong className="text-rose-300">{metrics.breachEventCount} breach incident{metrics.breachEventCount > 1 ? 's' : ''}</strong>{' '}
                  amounting to <strong className="text-amber-300">{formatDurationCompact(metrics.totalBreachTimeSeconds)}</strong> of accumulated breach time{' '}
                  ({metrics.breachRatioPercentage.toFixed(1)}% of observed runtime).{' '}
                  Average duration per breach event is <strong className="text-white">{formatDurationCompact(metrics.averageBreachDurationSeconds)}</strong>.
                  {metrics.breachDurationTrend === 'shortening' && ' Recent breaches are resolving faster, demonstrating improving system recovery.'}
                  {metrics.breachDurationTrend === 'lengthening' && ' Recent breaches are lasting longer, indicating capacity exhaustion or slower backpressure relief.'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-slate-400 font-mono">
              Configured Threshold: &gt;{threshold}
            </span>
          </div>
        </div>
      )}

      {/* Expandable Drilldown Table of Individual Breach Events */}
      {isDrilldownExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              Individual Breach Episode Registry ({metrics.episodes.length} recorded)
            </h3>
            <span className="text-[11px] text-slate-400">
              Sorted chronologically
            </span>
          </div>

          {metrics.episodes.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
              No breach events recorded in the current dataset or filter mode.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px] font-mono">
                  <tr>
                    <th className="py-2.5 px-3">Episode</th>
                    <th className="py-2.5 px-3">Start Time</th>
                    <th className="py-2.5 px-3">End Time</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Peak Queue</th>
                    <th className="py-2.5 px-3">Avg Queue</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                  {metrics.episodes.map(ep => (
                    <tr
                      key={ep.id}
                      className={`hover:bg-slate-900/40 transition-colors ${
                        ep.isOngoing ? 'bg-rose-950/20' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-semibold text-slate-100 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center text-[10px] text-slate-300">
                          #{ep.episodeNumber}
                        </span>
                        <span>Incident-{ep.episodeNumber}</span>
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {formatEpisodeTime(ep.startTime)}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {ep.isOngoing ? (
                          <span className="text-rose-400 font-semibold animate-pulse">Ongoing</span>
                        ) : (
                          formatEpisodeTime(ep.endTime)
                        )}
                      </td>
                      <td className="py-2 px-3 font-bold text-white">
                        {formatDurationCompact(ep.durationSeconds)}{' '}
                        <span className="text-[11px] text-slate-400 font-normal">
                          ({Math.round(ep.durationSeconds)}s)
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                          ep.peakCount > threshold + 3
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {ep.peakCount} items
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {ep.averageCount}
                      </td>
                      <td className="py-2 px-3">
                        {ep.isOngoing ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                            Active Breach
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            Resolved
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
