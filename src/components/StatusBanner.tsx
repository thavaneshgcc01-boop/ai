import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  TrendingUp,
  Clock,
  Gauge,
  Flame,
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { AlertState, Reading, SeverityTier } from '../types';
import {
  calculateSeverityTier,
  getThresholdPercentage,
  SEVERITY_TIERS,
  SeverityTierConfig,
} from '../lib/severity';

interface StatusBannerProps {
  state: AlertState;
  lastReading: Reading | null;
  threshold: number;
  sustainSeconds: number;
  lookaheadSeconds: number;
  breachStart: number | null;
  forecastSeconds: number | null;
  slope: number;
}

export const StatusBanner: React.FC<StatusBannerProps> = ({
  state,
  lastReading,
  threshold,
  sustainSeconds,
  lookaheadSeconds,
  breachStart,
  forecastSeconds,
  slope,
}) => {
  const [showTierDetails, setShowTierDetails] = useState(false);

  const currentCount = lastReading ? lastReading.count : 0;
  const currentTs = lastReading ? lastReading.timestamp : Date.now() / 1000;

  // Calculate severity tier based on queue length compared to threshold
  const activeTier: SeverityTier = calculateSeverityTier(currentCount, threshold, state);
  const tierConfig: SeverityTierConfig = SEVERITY_TIERS[activeTier];
  const thresholdPct = getThresholdPercentage(currentCount, threshold);

  // Clamped percentage for visual meter (0 - 100% capped display at 125% max)
  const meterFillPct = Math.min(100, Math.max(0, threshold > 0 ? (currentCount / threshold) * 100 : 0));

  // Calculate breach duration if active
  const breachDuration = breachStart !== null ? Math.max(0, currentTs - breachStart) : 0;
  const sustainProgress = Math.min(100, Math.round((breachDuration / sustainSeconds) * 100));

  // Tier badge styling helper
  const renderTierBadge = (size: 'sm' | 'md' = 'sm') => {
    const isSm = size === 'sm';
    const badgeColors = {
      low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      medium: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      high: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      critical: 'bg-rose-500/25 text-rose-200 border-rose-500/50 animate-pulse',
    }[activeTier];

    const icon = {
      low: <ShieldCheck className={isSm ? 'w-3.5 h-3.5 text-emerald-400' : 'w-4 h-4 text-emerald-400'} />,
      medium: <Activity className={isSm ? 'w-3.5 h-3.5 text-amber-400' : 'w-4 h-4 text-amber-400'} />,
      high: <AlertTriangle className={isSm ? 'w-3.5 h-3.5 text-orange-400' : 'w-4 h-4 text-orange-400'} />,
      critical: <AlertOctagon className={isSm ? 'w-3.5 h-3.5 text-rose-400' : 'w-4 h-4 text-rose-400'} />,
    }[activeTier];

    return (
      <div
        data-testid={`severity-tier-${activeTier}`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono font-bold tracking-wider uppercase text-xs shadow-sm ${badgeColors}`}
      >
        {icon}
        <span>Severity: {tierConfig.label}</span>
        <span className="text-[10px] opacity-75 font-normal">({thresholdPct}%)</span>
      </div>
    );
  };

  // Severity Tier Gauge Bar component rendered inside all banners
  const renderTierBar = () => {
    const tiers: SeverityTier[] = ['low', 'medium', 'high', 'critical'];

    return (
      <div className="mt-3.5 pt-3 border-t border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Gauge className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
              Queue Severity Spectrum:
            </span>
            <span className={`text-xs font-mono font-bold ${tierConfig.color.text}`}>
              {tierConfig.label} Tier ({thresholdPct}% capacity)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowTierDetails(!showTierDetails)}
            className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            <span>{showTierDetails ? 'Hide' : 'Explain'} Tiers</span>
            {showTierDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {/* 4-Tier Interactive Visual Segments */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {tiers.map((t) => {
            const cfg = SEVERITY_TIERS[t];
            const isCurrent = t === activeTier;
            return (
              <div
                key={t}
                className={`relative px-2 py-1.5 rounded-lg border text-center transition-all duration-200 ${
                  isCurrent
                    ? `${cfg.color.bg} ${cfg.color.border} ${cfg.color.ring} ring-1 shadow-sm`
                    : 'bg-slate-900/60 border-slate-800/80 opacity-60 hover:opacity-85'
                }`}
              >
                <div className="flex items-center justify-center gap-1 mb-0.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isCurrent ? cfg.color.barFill : 'bg-slate-600'
                    }`}
                  />
                  <span
                    className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                      isCurrent ? cfg.color.text : 'text-slate-400'
                    }`}
                  >
                    {cfg.label}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono hidden xs:block">
                  {cfg.rangeDescription}
                </div>
                {isCurrent && (
                  <div
                    className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 ${cfg.color.barFill}`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Continuous Capacity Meter with Tier Markers */}
        <div className="mt-2.5">
          <div className="relative w-full bg-slate-950/80 rounded-full h-2.5 overflow-hidden border border-slate-800">
            {/* Background tier zones */}
            <div className="absolute inset-0 flex">
              <div className="w-[50%] h-full bg-emerald-950/30 border-r border-slate-800/60" title="Low Tier (0-50%)" />
              <div className="w-[30%] h-full bg-amber-950/30 border-r border-slate-800/60" title="Medium Tier (50-80%)" />
              <div className="w-[20%] h-full bg-orange-950/30" title="High Tier (80-100%)" />
            </div>

            {/* Active meter fill */}
            <div
              className={`relative h-full transition-all duration-300 rounded-full ${
                activeTier === 'critical'
                  ? 'bg-gradient-to-r from-orange-500 via-rose-500 to-red-600'
                  : activeTier === 'high'
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-orange-600'
                  : activeTier === 'medium'
                  ? 'bg-gradient-to-r from-emerald-500 via-amber-500 to-amber-600'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${meterFillPct}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mt-1 px-0.5">
            <span>0</span>
            <span>50% ({Math.round(threshold * 0.5)})</span>
            <span>80% ({Math.round(threshold * 0.8)})</span>
            <span className="font-semibold text-rose-400/90">100% ({threshold} Limit)</span>
          </div>
        </div>

        {/* Expandable Tier Explanations */}
        {showTierDetails && (
          <div className="mt-3 p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-2 animate-fadeIn">
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Info className="w-3.5 h-3.5 text-sky-400" />
              <span>Severity Tier Hierarchy & Queue Capacity:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-emerald-950/20 border border-emerald-900/40">
                <div className="font-bold text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Low Tier (&lt; 50% Limit)
                </div>
                <p className="text-slate-400 mt-0.5">Optimal operational cushion. Queue handles inbound rate comfortably.</p>
              </div>
              <div className="p-2 rounded bg-amber-950/20 border border-amber-900/40">
                <div className="font-bold text-amber-400 flex items-center gap-1">
                  <Activity className="w-3 h-3" /> Medium Tier (50% – 79% Limit)
                </div>
                <p className="text-slate-400 mt-0.5">Elevated traffic volume. Inflow outpacing baseline clearance rate.</p>
              </div>
              <div className="p-2 rounded bg-orange-950/20 border border-orange-900/40">
                <div className="font-bold text-orange-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> High Tier (80% – 99% Limit)
                </div>
                <p className="text-slate-400 mt-0.5">Near breach threshold or linear projection heading to breach.</p>
              </div>
              <div className="p-2 rounded bg-rose-950/20 border border-rose-900/40">
                <div className="font-bold text-rose-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" /> Critical Tier (≥ 100% Limit)
                </div>
                <p className="text-slate-400 mt-0.5">Queue actively exceeds capacity limit. Sustained breach incident active.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* 1. ACTIVE BREACH STATE */}
      {state === 'active_breach' && (
        <div
          id="active-breach-banner"
          className="p-4 sm:p-5 rounded-xl border border-rose-500/50 bg-gradient-to-r from-rose-950/70 via-rose-900/35 to-slate-900/70 shadow-lg shadow-rose-950/40"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0 animate-bounce">
                <AlertOctagon className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs uppercase tracking-wider font-bold text-rose-400 font-mono">
                    Incident in progress
                  </span>
                  <span className="text-xs bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded border border-rose-500/30 font-mono">
                    Level 1 Priority
                  </span>
                  {renderTierBadge('sm')}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                  Active Breach: Waiting Count <span className="text-rose-300 font-mono">{currentCount}</span> &gt; Threshold {threshold}
                </h2>
                <p className="text-sm text-rose-200/80 mt-1 max-w-2xl">
                  The queue has remained continuously above the critical threshold for{' '}
                  <span className="font-semibold text-rose-100 font-mono">{Math.round(breachDuration)}s</span>{' '}
                  (configured sustain requirement: <span className="font-mono font-semibold">{sustainSeconds}s</span>).
                </p>
              </div>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-t-0 border-rose-900/40 pt-3 md:pt-0 gap-2">
              <div className="text-left md:text-right">
                <span className="text-xs text-rose-300/80">Continuous Over-Threshold</span>
                <div className="text-xl font-mono font-bold text-white">
                  {Math.round(breachDuration)}s / {sustainSeconds}s
                </div>
              </div>
              <div className="w-32 bg-rose-950/80 rounded-full h-2 overflow-hidden border border-rose-800/60">
                <div
                  className="bg-rose-500 h-full transition-all duration-300"
                  style={{ width: `${sustainProgress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Color-coded severity tier spectrum */}
          {renderTierBar()}
        </div>
      )}

      {/* 2. PREDICTED BREACH STATE */}
      {state === 'predicted_breach' && (
        <div
          id="predicted-breach-banner"
          className="p-4 sm:p-5 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/50 via-amber-900/25 to-slate-900/60 shadow-lg shadow-amber-950/20"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs uppercase tracking-wider font-bold text-amber-400 font-mono">
                    Proactive Early Warning
                  </span>
                  <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 font-mono">
                    Linear Forecast Breach
                  </span>
                  {renderTierBadge('sm')}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                  Predicted Breach: Trending toward threshold {threshold} in{' '}
                  <span className="text-amber-300 font-mono font-bold">
                    ~{forecastSeconds !== null ? Math.round(forecastSeconds) : 0}s
                  </span>
                </h2>
                <p className="text-sm text-amber-200/80 mt-1 max-w-2xl">
                  Linear least-squares regression projected across the recent window indicates queue arrival rate will cross threshold {threshold} well within the {lookaheadSeconds}s lookahead horizon.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-slate-900/60 border border-amber-500/30 px-4 py-2.5 rounded-lg shrink-0">
              <div>
                <div className="text-xs text-amber-300/80 font-medium">Estimated Crossing</div>
                <div className="text-lg font-mono font-bold text-amber-200">
                  {forecastSeconds !== null ? `+${Math.round(forecastSeconds)}s` : 'Immediate'}
                </div>
              </div>
              <div className="h-8 w-px bg-amber-500/30" />
              <div>
                <div className="text-xs text-amber-300/80 font-medium">Slope Velocity</div>
                <div className="text-lg font-mono font-bold text-white">
                  +{(slope * 60).toFixed(1)}/min
                </div>
              </div>
            </div>
          </div>

          {/* Color-coded severity tier spectrum */}
          {renderTierBar()}
        </div>
      )}

      {/* 3. NORMAL STATE (Dynamically colored by Severity Tier based on queue length) */}
      {state === 'normal' && (
        <div
          id="normal-state-banner"
          className={`p-4 sm:p-5 rounded-xl border transition-all duration-300 ${
            activeTier === 'critical'
              ? 'border-rose-500/50 bg-gradient-to-r from-rose-950/40 via-slate-900/80 to-slate-900/90 shadow-lg shadow-rose-950/20'
              : activeTier === 'high'
              ? 'border-orange-500/40 bg-gradient-to-r from-orange-950/40 via-slate-900/80 to-slate-900/90 shadow-lg shadow-orange-950/20'
              : activeTier === 'medium'
              ? 'border-amber-500/40 bg-gradient-to-r from-amber-950/35 via-slate-900/80 to-slate-900/90 shadow-lg shadow-amber-950/15'
              : 'border-slate-800 bg-slate-900/70 backdrop-blur'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                  activeTier === 'critical'
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                    : activeTier === 'high'
                    ? 'bg-orange-500/15 border-orange-500/30 text-orange-400'
                    : activeTier === 'medium'
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                }`}
              >
                {activeTier === 'critical' ? (
                  <Flame className="w-6 h-6 animate-pulse" />
                ) : activeTier === 'high' ? (
                  <AlertTriangle className="w-6 h-6 text-orange-400" />
                ) : activeTier === 'medium' ? (
                  <Activity className="w-6 h-6 text-amber-400" />
                ) : (
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-xs uppercase tracking-wider font-semibold font-mono ${
                      activeTier === 'critical'
                        ? 'text-rose-400'
                        : activeTier === 'high'
                        ? 'text-orange-400'
                        : activeTier === 'medium'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {activeTier === 'critical'
                      ? 'Threshold Exceeded'
                      : activeTier === 'high'
                      ? 'High Urgency Load'
                      : activeTier === 'medium'
                      ? 'Elevated Queue'
                      : 'System Healthy'}
                  </span>
                  {renderTierBadge('sm')}
                  <span className="text-xs text-slate-400 font-mono hidden md:inline">
                    {tierConfig.urgencyText}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-slate-100 mt-0.5">
                  Queue Length: <span className="font-mono font-bold text-white">{currentCount}</span> / Limit {threshold}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    ({thresholdPct}% utilization)
                  </span>
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400 border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
              <div className="flex items-center gap-1.5 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Sustain: <strong className="text-slate-200 font-mono">{sustainSeconds}s</strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50">
                <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Lookahead: <strong className="text-slate-200 font-mono">{lookaheadSeconds}s</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Color-coded severity tier spectrum */}
          {renderTierBar()}
        </div>
      )}
    </div>
  );
};
