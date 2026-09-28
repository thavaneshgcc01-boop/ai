import React from 'react';
import { Sliders, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { MonitorConfig } from '../types';

interface ParameterPanelProps {
  config: MonitorConfig;
  onChangeConfig: (newConfig: Partial<MonitorConfig>) => void;
  onResetDefaults: () => void;
}

export const ParameterPanel: React.FC<ParameterPanelProps> = ({
  config,
  onChangeConfig,
  onResetDefaults,
}) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Detector Configuration & Tuning
          </h3>
        </div>
        <button
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Defaults</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* 1. Threshold */}
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="param-threshold" className="text-xs font-medium text-slate-300">
              Threshold (limit)
            </label>
            <span className="text-xs font-mono font-bold text-rose-400">
              {config.threshold}
            </span>
          </div>
          <input
            id="param-threshold"
            type="range"
            min="2"
            max="30"
            step="1"
            value={config.threshold}
            onChange={e => onChangeConfig({ threshold: parseInt(e.target.value) })}
            className="w-full accent-rose-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
            Target boundary count for breach detection
          </p>
        </div>

        {/* 2. Sustain Seconds (Reactive) */}
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="param-sustain" className="text-xs font-medium text-slate-300">
              Sustain Time
            </label>
            <span className="text-xs font-mono font-bold text-indigo-300">
              {config.sustain_seconds}s
            </span>
          </div>
          <input
            id="param-sustain"
            type="range"
            min="30"
            max="300"
            step="15"
            value={config.sustain_seconds}
            onChange={e => onChangeConfig({ sustain_seconds: parseFloat(e.target.value) })}
            className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
            Reactive: Must exceed threshold continuously for this duration
          </p>
        </div>

        {/* 3. Lookahead Seconds (Predictive) */}
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="param-lookahead" className="text-xs font-medium text-slate-300">
              Lookahead Horizon
            </label>
            <span className="text-xs font-mono font-bold text-amber-300">
              {config.lookahead_seconds}s
            </span>
          </div>
          <input
            id="param-lookahead"
            type="range"
            min="30"
            max="360"
            step="30"
            value={config.lookahead_seconds}
            onChange={e => onChangeConfig({ lookahead_seconds: parseFloat(e.target.value) })}
            className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
            Predictive: Early warning window for projected crossing
          </p>
        </div>

        {/* 4. Window Seconds (History) */}
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="param-window" className="text-xs font-medium text-slate-300">
              Window History
            </label>
            <span className="text-xs font-mono font-bold text-slate-300">
              {config.window_seconds}s
            </span>
          </div>
          <input
            id="param-window"
            type="range"
            min="60"
            max="600"
            step="30"
            value={config.window_seconds}
            onChange={e => onChangeConfig({ window_seconds: parseFloat(e.target.value) })}
            className="w-full accent-slate-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
            Sliding lookback window kept for trend calculation
          </p>
        </div>

        {/* 5. Min Samples for Forecast */}
        <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="param-min-samples" className="text-xs font-medium text-slate-300">
              Min Samples
            </label>
            <span className="text-xs font-mono font-bold text-slate-300">
              {config.min_samples_for_forecast}
            </span>
          </div>
          <input
            id="param-min-samples"
            type="range"
            min="2"
            max="10"
            step="1"
            value={config.min_samples_for_forecast}
            onChange={e => onChangeConfig({ min_samples_for_forecast: parseInt(e.target.value) })}
            className="w-full accent-slate-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
            Minimum historical readings required before trend fitting
          </p>
        </div>
      </div>

      {/* Advanced 60% Milestone Tuning Controls: Hysteresis, Cooldown, and Recency Weighting */}
      <div className="mt-4 pt-3 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400 mb-2.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Advanced Anti-Flapping & Forecasting Parameters (Review 2 — 60% Milestone)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Hysteresis Offset */}
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800/60">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="param-hysteresis" className="text-xs font-medium text-slate-300">
                Hysteresis Delta (Δh)
              </label>
              <span className="text-xs font-mono font-bold text-emerald-400">
                {config.hysteresis_count ?? 1} items
              </span>
            </div>
            <input
              id="param-hysteresis"
              type="range"
              min="0"
              max="5"
              step="1"
              value={config.hysteresis_count ?? 1}
              onChange={e => onChangeConfig({ hysteresis_count: parseInt(e.target.value) })}
              className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <p className="text-[10px] text-slate-500 mt-1 leading-tight">
              Queue must drop below {config.threshold - (config.hysteresis_count ?? 1)} to clear active breach
            </p>
          </div>

          {/* Cooldown Seconds */}
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800/60">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="param-cooldown" className="text-xs font-medium text-slate-300">
                Anti-Flap Cooldown
              </label>
              <span className="text-xs font-mono font-bold text-indigo-300">
                {config.cooldown_seconds ?? 30}s
              </span>
            </div>
            <input
              id="param-cooldown"
              type="range"
              min="0"
              max="120"
              step="10"
              value={config.cooldown_seconds ?? 30}
              onChange={e => onChangeConfig({ cooldown_seconds: parseInt(e.target.value) })}
              className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <p className="text-[10px] text-slate-500 mt-1 leading-tight">
              Suppresses rapid oscillating de-escalations during noisy traffic
            </p>
          </div>

          {/* Recency-Weighted Decay */}
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800/60 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Recency Weighting
              </label>
              <button
                type="button"
                onClick={() => onChangeConfig({ weighted_decay: !config.weighted_decay })}
                className={`px-2.5 py-1 rounded text-xs font-mono font-semibold transition-colors ${
                  config.weighted_decay
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {config.weighted_decay ? 'WEIGHTED OLS' : 'UNWEIGHTED'}
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mt-2 leading-tight">
              {config.weighted_decay
                ? 'Recent readings are exponentially weighted to respond faster to sudden surges'
                : 'Standard Ordinary Least Squares giving equal weight across the sliding window'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
