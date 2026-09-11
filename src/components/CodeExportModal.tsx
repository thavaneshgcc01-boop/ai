import React, { useState } from 'react';
import { X, Copy, Check, Terminal, Code2 } from 'lucide-react';
import { MonitorConfig } from '../types';

interface CodeExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: MonitorConfig;
}

export const CodeExportModal: React.FC<CodeExportModalProps> = ({
  isOpen,
  onClose,
  config,
}) => {
  const [activeTab, setActiveTab] = useState<'python' | 'typescript'>('python');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const pythonCode = `from __future__ import annotations
from dataclasses import dataclass, field
from collections import deque
from enum import Enum
from typing import Callable, Optional
import time


class AlertState(Enum):
    NORMAL = "normal"
    PREDICTED_BREACH = "predicted_breach"
    ACTIVE_BREACH = "active_breach"


@dataclass
class Reading:
    timestamp: float
    count: int


@dataclass
class QueueAlertMonitor:
    threshold: int = ${config.threshold}
    sustain_seconds: float = ${config.sustain_seconds}       # reactive: must stay above threshold this long
    window_seconds: float = ${config.window_seconds}        # how much history to keep for trend-fitting
    min_samples_for_forecast: int = ${config.min_samples_for_forecast}    # don't forecast on too little data
    lookahead_seconds: float = ${config.lookahead_seconds}     # how far ahead to project the trend
    on_alert: Optional[Callable[[AlertState, dict], None]] = None

    _history: deque = field(default_factory=deque, init=False)
    _state: AlertState = field(default=AlertState.NORMAL, init=False)
    _breach_start: Optional[float] = field(default=None, init=False)

    def ingest(self, count: int, timestamp: Optional[float] = None) -> AlertState:
        """Feed a new queue-length reading. Returns the current AlertState."""
        ts = timestamp if timestamp is not None else time.time()
        self._history.append(Reading(ts, count))
        self._trim_history(ts)

        is_over = count > self.threshold
        forecast = self._forecast_breach(ts)

        new_state = self._resolve_state(is_over, ts, forecast)

        if new_state != self._state:
            self._fire(new_state, count, forecast)
            self._state = new_state

        return self._state

    def _trim_history(self, now: float) -> None:
        while self._history and now - self._history[0].timestamp > self.window_seconds:
            self._history.popleft()

    def _resolve_state(self, is_over: bool, ts: float, forecast: Optional[float]) -> AlertState:
        if is_over:
            if self._breach_start is None:
                self._breach_start = ts
            elif ts - self._breach_start >= self.sustain_seconds:
                return AlertState.ACTIVE_BREACH
        else:
            self._breach_start = None

        if forecast is not None and forecast <= self.lookahead_seconds:
            return AlertState.PREDICTED_BREACH

        return AlertState.NORMAL

    def _forecast_breach(self, now: float) -> Optional[float]:
        pts = list(self._history)
        if len(pts) < self.min_samples_for_forecast:
            return None

        xs = [p.timestamp - now for p in pts]   # relative time, seconds (<=0)
        ys = [p.count for p in pts]
        n = len(pts)

        mean_x = sum(xs) / n
        mean_y = sum(ys) / n
        num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
        den = sum((x - mean_x) ** 2 for x in xs)

        if den == 0:
            return None

        slope = num / den
        intercept = mean_y - slope * mean_x
        current_projected = intercept

        if slope <= 0:
            return None

        if current_projected > self.threshold:
            return 0.0

        seconds_to_cross = (self.threshold - intercept) / slope
        return seconds_to_cross if seconds_to_cross >= 0 else None

    def _fire(self, state: AlertState, count: int, forecast: Optional[float]) -> None:
        if self.on_alert:
            self.on_alert(state, {
                "count": count,
                "threshold": self.threshold,
                "forecast_seconds": forecast,
            })
`;

  const tsCode = `export type AlertState = 'normal' | 'predicted_breach' | 'active_breach';

export interface Reading {
  timestamp: number;
  count: number;
}

export class QueueAlertMonitor {
  threshold = ${config.threshold};
  sustain_seconds = ${config.sustain_seconds};
  window_seconds = ${config.window_seconds};
  min_samples_for_forecast = ${config.min_samples_for_forecast};
  lookahead_seconds = ${config.lookahead_seconds};

  private _history: Reading[] = [];
  private _state: AlertState = 'normal';
  private _breach_start: number | null = null;
  on_alert?: (state: AlertState, info: { count: number; threshold: number; forecast_seconds: number | null }) => void;

  ingest(count: number, timestamp?: number): AlertState {
    const ts = timestamp ?? Date.now() / 1000;
    this._history.push({ timestamp: ts, count });
    
    // Trim history
    while (this._history.length && ts - this._history[0].timestamp > this.window_seconds) {
      this._history.shift();
    }

    const is_over = count > this.threshold;
    const forecast = this._forecast_breach(ts);
    const newState = this._resolve_state(is_over, ts, forecast);

    if (newState !== this._state) {
      this._state = newState;
      this.on_alert?.(newState, { count, threshold: this.threshold, forecast_seconds: forecast });
    }
    return this._state;
  }

  private _resolve_state(is_over: boolean, ts: number, forecast: number | null): AlertState {
    if (is_over) {
      if (this._breach_start === null) this._breach_start = ts;
      else if (ts - this._breach_start >= this.sustain_seconds) return 'active_breach';
    } else {
      this._breach_start = null;
    }

    if (forecast !== null && forecast <= this.lookahead_seconds) {
      return 'predicted_breach';
    }
    return 'normal';
  }

  private _forecast_breach(now: number): number | null {
    if (this._history.length < this.min_samples_for_forecast) return null;
    const xs = this._history.map(p => p.timestamp - now);
    const ys = this._history.map(p => p.count);
    const n = this._history.length;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;

    let num = 0, den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - meanX) * (ys[i] - meanY);
      den += (xs[i] - meanX) ** 2;
    }
    if (den === 0) return null;
    const slope = num / den;
    const intercept = meanY - slope * meanX;
    if (slope <= 0) return null;
    if (intercept > this.threshold) return 0;
    const seconds = (this.threshold - intercept) / slope;
    return seconds >= 0 ? seconds : null;
  }
}
`;

  const codeToShow = activeTab === 'python' ? pythonCode : tsCode;

  const handleCopy = () => {
    navigator.clipboard.writeText(codeToShow);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-200">
              Export Production Code Snippet
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 pt-3 flex items-center justify-between border-b border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('python')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors border-b-2 ${
                activeTab === 'python'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Python 3 (from prompt)
            </button>
            <button
              onClick={() => setActiveTab('typescript')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors border-b-2 ${
                activeTab === 'typescript'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              TypeScript / Node.js
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 rounded-md font-medium transition-colors mb-2 shadow-sm"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied to Clipboard' : 'Copy Code'}</span>
          </button>
        </div>

        <div className="p-4 overflow-y-auto font-mono text-xs text-slate-300 bg-slate-950 flex-1">
          <pre className="overflow-x-auto whitespace-pre">
            <code>{codeToShow}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
