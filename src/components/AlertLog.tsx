import React from 'react';
import { Bell, Trash2, CheckCircle2, AlertTriangle, AlertOctagon, Copy, Check } from 'lucide-react';
import { AlertEvent } from '../types';

interface AlertLogProps {
  events: AlertEvent[];
  onClear: () => void;
}

export const AlertLog: React.FC<AlertLogProps> = ({ events, onClear }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    const text = events
      .map(
        e =>
          `[${new Date(e.timestamp * 1000).toISOString()}] ${e.state.toUpperCase()}: ${e.message} (count=${e.count}, threshold=${e.threshold}${
            e.forecast_seconds !== null ? `, forecast_seconds=${Math.round(e.forecast_seconds)}` : ''
          })`
      )
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStateIcon = (state: string) => {
    switch (state) {
      case 'active_breach':
        return <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'predicted_breach':
        return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'normal':
      default:
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Dispatched Alert Event Stream ({events.length})
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {events.length > 0 && (
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied!' : 'Copy Stream'}</span>
            </button>
          )}
          <button
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-300 px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="text-center py-8 text-slate-500 text-xs">
          No alert events fired yet. Ingest readings or run a preset simulation to observe transitions between NORMAL, PREDICTED_BREACH, and ACTIVE_BREACH.
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {events.map(event => (
            <div
              key={event.id}
              className={`p-2.5 rounded-lg border text-xs font-mono transition-all flex items-start gap-2.5 ${
                event.state === 'active_breach'
                  ? 'bg-rose-950/30 border-rose-800/40 text-rose-200'
                  : event.state === 'predicted_breach'
                  ? 'bg-amber-950/30 border-amber-800/40 text-amber-200'
                  : 'bg-emerald-950/20 border-emerald-800/30 text-emerald-200'
              }`}
            >
              <div className="mt-0.5">{getStateIcon(event.state)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <span className="uppercase tracking-wider">{event.state.replace('_', ' ')}</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      ({event.previousState} → {event.state})
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {new Date(event.timestamp * 1000).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-[11px] leading-relaxed opacity-90">{event.message}</div>
                <div className="mt-1 flex items-center gap-3 text-[10px] text-slate-400">
                  <span>Count: <strong className="text-slate-200">{event.count}</strong></span>
                  <span>Threshold: <strong className="text-slate-200">{event.threshold}</strong></span>
                  {event.forecast_seconds !== null && (
                    <span>ETA: <strong className="text-amber-300">~{Math.round(event.forecast_seconds)}s</strong></span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
