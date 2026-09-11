import React, { useState } from 'react';
import { Play, Pause, FastForward, Plus, Sparkles, RefreshCw, Zap, Sliders, ArrowUpRight } from 'lucide-react';

interface SimulationControlsProps {
  onIngest: (count: number, deltaSeconds?: number) => void;
  onRunPreset: (counts: number[], intervalSeconds: number) => void;
  isSimulating: boolean;
  onToggleSimulate: () => void;
  simulationSpeed: number;
  onChangeSpeed: (speed: number) => void;
  currentCount: number;
}

export const SimulationControls: React.FC<SimulationControlsProps> = ({
  onIngest,
  onRunPreset,
  isSimulating,
  onToggleSimulate,
  simulationSpeed,
  onChangeSpeed,
  currentCount,
}) => {
  const [manualCount, setManualCount] = useState<number>(currentCount || 5);
  const [deltaSec, setDeltaSec] = useState<number>(30);

  // Canonical sequence from the user's prompt
  const CANONICAL_COUNTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 10, 9, 6, 4];

  // False alarm: spikes for only 60s, then drops (verifies reactive sustain works)
  const FALSE_ALARM_COUNTS = [4, 4, 5, 11, 12, 4, 3, 4];

  // Runaway surge: fast climb that triggers predicted breach then active breach
  const SURGE_COUNTS = [3, 4, 6, 8, 12, 16, 20, 24];

  // Slow creep
  const SLOW_CREEP_COUNTS = [2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8, 9];

  // Normal fluctuating traffic
  const HEALTHY_COUNTS = [3, 4, 5, 4, 3, 5, 4, 3, 4];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Simulation & Ingest Hub
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Speed:</span>
          {[1, 2, 5].map(speed => (
            <button
              key={`speed-${speed}`}
              onClick={() => onChangeSpeed(speed)}
              className={`px-2 py-0.5 rounded font-mono text-xs transition-colors ${
                simulationSpeed === speed
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {/* Preset Scenarios */}
        <div>
          <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Preset Test Scenarios</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <button
              id="preset-canonical-btn"
              onClick={() => onRunPreset(CANONICAL_COUNTS, 30)}
              className="text-left p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300 group-hover:text-indigo-200">
                  Canonical Code Example
                </span>
                <span className="text-[10px] font-mono text-slate-500">13 pts</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-mono">
                [3, 4, 5, 6, 7, 8, 9, 10, 11, 10, 9, 6, 4]
              </p>
              <span className="inline-block mt-1.5 text-[10px] text-slate-400">
                Tests predictive warning → sustain breach → recovery
              </span>
            </button>

            <button
              id="preset-false-alarm-btn"
              onClick={() => onRunPreset(FALSE_ALARM_COUNTS, 30)}
              className="text-left p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/50 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-400 group-hover:text-emerald-300">
                  False Alarm Suppression
                </span>
                <span className="text-[10px] font-mono text-slate-500">8 pts</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-mono">
                [4, 4, 5, 11, 12, 4, 3, 4]
              </p>
              <span className="inline-block mt-1.5 text-[10px] text-slate-400">
                Spikes for 60s &lt; 120s sustain: avoids false active breach
              </span>
            </button>

            <button
              id="preset-surge-btn"
              onClick={() => onRunPreset(SURGE_COUNTS, 30)}
              className="text-left p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-rose-500/50 hover:bg-slate-800/50 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-400 group-hover:text-rose-300">
                  Rapid Runaway Surge
                </span>
                <span className="text-[10px] font-mono text-slate-500">8 pts</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-mono">
                [3, 4, 6, 8, 12, 16, 20, 24]
              </p>
              <span className="inline-block mt-1.5 text-[10px] text-slate-400">
                Steep trend triggers early alert and full active breach
              </span>
            </button>

            <button
              id="preset-creep-btn"
              onClick={() => onRunPreset(SLOW_CREEP_COUNTS, 30)}
              className="text-left p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/50 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-300 group-hover:text-amber-200">
                  Slow Morning Incline
                </span>
                <span className="text-[10px] font-mono text-slate-500">12 pts</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-mono">
                [2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8, 9]
              </p>
              <span className="inline-block mt-1.5 text-[10px] text-slate-400">
                Gradual slope projects breach minutes ahead
              </span>
            </button>

            <button
              id="preset-healthy-btn"
              onClick={() => onRunPreset(HEALTHY_COUNTS, 30)}
              className="text-left p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-slate-600 hover:bg-slate-800/50 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 group-hover:text-slate-200">
                  Healthy Workload
                </span>
                <span className="text-[10px] font-mono text-slate-500">9 pts</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 font-mono">
                [3, 4, 5, 4, 3, 5, 4, 3, 4]
              </p>
              <span className="inline-block mt-1.5 text-[10px] text-slate-400">
                Safe fluctuations with zero alerts
              </span>
            </button>
          </div>
        </div>

        {/* Manual Ingest Bar */}
        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              Manual Sample Ingestion (<code className="text-indigo-300 font-mono">monitor.ingest(count, timestamp)</code>)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="manual-count-input" className="text-xs text-slate-400">Queue Count:</label>
              <input
                id="manual-count-input"
                type="number"
                min="0"
                max="50"
                value={manualCount}
                onChange={e => setManualCount(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-20 px-2.5 py-1 bg-slate-900 border border-slate-700 rounded text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setManualCount(c => Math.max(0, c - 1))}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => setManualCount(c => c + 1)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setManualCount(c => c + 5)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
                >
                  +5
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="delta-sec-select" className="text-xs text-slate-400">Interval:</label>
              <select
                id="delta-sec-select"
                value={deltaSec}
                onChange={e => setDeltaSec(parseInt(e.target.value))}
                className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value={10}>+10s</option>
                <option value={30}>+30s</option>
                <option value={60}>+60s</option>
              </select>
            </div>

            <button
              id="ingest-sample-btn"
              onClick={() => onIngest(manualCount, deltaSec)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-medium transition-colors ml-auto shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ingest Reading</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
