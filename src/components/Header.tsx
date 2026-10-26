import React from 'react';
import { Activity, Bell, Code, RotateCcw, Play, Pause, Zap, History, Layers, FileText, ShieldCheck, Flame, TrendingUp } from 'lucide-react';
import { AlertState } from '../types';

interface HeaderProps {
  state: AlertState;
  onReset: () => void;
  onOpenCode: () => void;
  onOpenPhaseReport?: () => void;
  isSimulating: boolean;
  onToggleSimulate: () => void;
  sampleCount: number;
  activeTab: 'live' | 'historical' | 'benchmarks' | 'integrations' | 'tests' | 'combined' | 'stability';
  onSelectTab: (tab: 'live' | 'historical' | 'benchmarks' | 'integrations' | 'tests' | 'combined' | 'stability') => void;
}

export const Header: React.FC<HeaderProps> = ({
  state,
  onReset,
  onOpenCode,
  onOpenPhaseReport,
  isSimulating,
  onToggleSimulate,
  sampleCount,
  activeTab,
  onSelectTab,
}) => {
  const getBadge = () => {
    switch (state) {
      case 'active_breach':
        return (
          <span id="active-breach-badge" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
            ACTIVE BREACH
          </span>
        );
      case 'predicted_breach':
        return (
          <span id="predicted-breach-badge" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            PREDICTED BREACH
          </span>
        );
      case 'normal':
      default:
        return (
          <span id="normal-state-badge" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            NORMAL STATUS
          </span>
        );
    }
  };

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-30 px-4 sm:px-6 py-3 space-y-3">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-sm">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-100 tracking-tight">Queue Alert System</h1>
              {getBadge()}
            </div>
            <p className="text-xs text-slate-400">
              Dual detection: Reactive sustain + Proactive linear regression forecast
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800/80 text-slate-300 border border-slate-700/60 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
            <span>{sampleCount} samples</span>
          </div>

          <button
            id="live-sim-toggle-btn"
            onClick={onToggleSimulate}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              isSimulating
                ? 'bg-amber-500/20 text-amber-200 border-amber-500/50 hover:bg-amber-500/30'
                : 'bg-indigo-600 text-white border-indigo-500 hover:bg-indigo-500 shadow-sm'
            }`}
          >
            {isSimulating ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause Stream</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Run Stream</span>
              </>
            )}
          </button>

          <button
            id="code-snippet-btn"
            onClick={onOpenCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-750 transition-colors"
          >
            <Code className="w-3.5 h-3.5 text-slate-400" />
            <span>Code</span>
          </button>

          {onOpenPhaseReport && (
            <button
              id="student-phase-report-btn"
              onClick={onOpenPhaseReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white border border-emerald-500 hover:bg-emerald-500 transition-all shadow-md ring-2 ring-emerald-400/40 hover:ring-emerald-400"
              title="Click to write & submit your Student Phase Report"
            >
              <FileText className="w-3.5 h-3.5 text-white" />
              <span>Student Phase Report</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-700/90 text-emerald-100 font-bold tracking-wide">
                Write & Submit
              </span>
            </button>
          )}

          <button
            id="reset-monitor-btn"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800/80 text-slate-300 border border-slate-700 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            title="Clear all readings and reset state"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Navigation View Tabs */}
      <div className="max-w-7xl mx-auto flex items-center justify-between border-t border-slate-800/80 pt-2.5 overflow-x-auto">
        <div className="flex items-center bg-slate-950/80 p-1 rounded-lg border border-slate-800 flex-nowrap">
          <button
            onClick={() => onSelectTab('historical')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'historical'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historical Queue</span>
          </button>

          <button
            onClick={() => onSelectTab('live')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'live'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Monitor</span>
          </button>

          <button
            onClick={() => onSelectTab('benchmarks')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'benchmarks'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Stress Benchmarks</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono">60%</span>
          </button>

          <button
            onClick={() => onSelectTab('integrations')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'integrations'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-emerald-400" />
            <span>Webhooks & Traces</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono">60%</span>
          </button>

          <button
            onClick={() => onSelectTab('tests')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'tests'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
            <span>Unit Tests & Resilience</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-mono">100%</span>
          </button>

          <button
            onClick={() => onSelectTab('stability')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'stability'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
            <span>Stability Trend</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-mono">Moving Avg</span>
          </button>

          <button
            onClick={() => onSelectTab('combined')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap transition-all ${
              activeTab === 'combined'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Combined</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 font-mono flex items-center gap-0.5">
              <Flame className="w-2.5 h-2.5 text-rose-400" /> Heatmap
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
