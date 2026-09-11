import React from 'react';
import { ShieldCheck, AlertTriangle, AlertOctagon, TrendingUp, Clock, Target, Gauge } from 'lucide-react';
import { AlertState, Reading } from '../types';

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
  const currentCount = lastReading ? lastReading.count : 0;
  const currentTs = lastReading ? lastReading.timestamp : Date.now() / 1000;

  // Calculate breach duration if active
  const breachDuration = breachStart !== null ? Math.max(0, currentTs - breachStart) : 0;
  const sustainProgress = Math.min(100, Math.round((breachDuration / sustainSeconds) * 100));

  return (
    <div className="w-full">
      {state === 'active_breach' && (
        <div id="active-breach-banner" className="p-4 sm:p-5 rounded-xl border border-rose-500/40 bg-gradient-to-r from-rose-950/60 via-rose-900/30 to-slate-900/60 shadow-lg shadow-rose-950/30">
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
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                  Active Breach: Waiting Count {currentCount} &gt; Threshold {threshold}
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
        </div>
      )}

      {state === 'predicted_breach' && (
        <div id="predicted-breach-banner" className="p-4 sm:p-5 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-950/50 via-amber-900/25 to-slate-900/60 shadow-lg shadow-amber-950/20">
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
        </div>
      )}

      {state === 'normal' && (
        <div id="normal-state-banner" className="p-4 sm:p-5 rounded-xl border border-slate-800 bg-slate-900/70 backdrop-blur">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase tracking-wider font-semibold text-emerald-400 font-mono">
                    System Healthy
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    All queues operating within safe limits
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-slate-100 mt-0.5">
                  Queue Length: <span className="font-mono font-bold text-white">{currentCount}</span> / Limit {threshold}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400 border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
              <div className="flex items-center gap-1.5 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Sustain window: <strong className="text-slate-200 font-mono">{sustainSeconds}s</strong></span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50">
                <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                <span>Forecast horizon: <strong className="text-slate-200 font-mono">{lookaheadSeconds}s</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
