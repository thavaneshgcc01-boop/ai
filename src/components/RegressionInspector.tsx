import React from 'react';
import { Calculator, CheckCircle2, XCircle, ArrowRight, HelpCircle } from 'lucide-react';
import { RegressionDetails, AlertState } from '../types';

interface RegressionInspectorProps {
  regression: RegressionDetails;
  threshold: number;
  sustainSeconds: number;
  lookaheadSeconds: number;
  minSamples: number;
  currentCount: number;
  breachDuration: number;
  state: AlertState;
}

export const RegressionInspector: React.FC<RegressionInspectorProps> = ({
  regression,
  threshold,
  sustainSeconds,
  lookaheadSeconds,
  minSamples,
  currentCount,
  breachDuration,
  state,
}) => {
  const isOver = currentCount > threshold;
  const isSustained = breachDuration >= sustainSeconds;
  const isForecastBreach =
    regression.secondsToCross !== null && regression.secondsToCross <= lookaheadSeconds;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-200">
            Detection Logic & Regression Inspector
          </h3>
        </div>
        <span className="text-xs font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700/60">
          Least Squares Math Engine
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left Column: Linear Regression Variables */}
        <div className="bg-slate-950/60 rounded-lg p-3.5 border border-slate-800/80">
          <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center justify-between">
            <span>Regression Parameters</span>
            <span className="text-slate-500 font-mono">y = m·x + c</span>
          </div>

          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800/50">
              <span className="text-slate-400">Samples in Window (n):</span>
              <span className="font-semibold text-slate-200">
                {regression.ptsCount} / min {minSamples}
              </span>
            </div>

            <div className="flex items-center justify-between pb-1 border-b border-slate-800/50">
              <span className="text-slate-400">Slope m (counts/s):</span>
              <span className={`font-semibold ${regression.slope > 0 ? 'text-amber-400' : 'text-slate-200'}`}>
                {regression.hasEnoughSamples
                  ? `${regression.slope.toFixed(4)}/s (${(regression.slope * 60).toFixed(1)}/min)`
                  : 'N/A (insufficient data)'}
              </span>
            </div>

            <div className="flex items-center justify-between pb-1 border-b border-slate-800/50">
              <span className="text-slate-400">Intercept c (value at x=0):</span>
              <span className="font-semibold text-slate-200">
                {regression.hasEnoughSamples
                  ? regression.intercept.toFixed(2)
                  : 'N/A'}
              </span>
            </div>

            <div className="flex items-center justify-between pb-1 border-b border-slate-800/50">
              <span className="text-slate-400">Time to cross threshold:</span>
              <span className="font-semibold text-amber-300">
                {regression.secondsToCross !== null
                  ? `~${Math.round(regression.secondsToCross)}s`
                  : regression.slope <= 0
                  ? 'None (flat/shrinking)'
                  : 'None (outside window)'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-400">Crossing within lookahead:</span>
              <span className={`font-semibold ${isForecastBreach ? 'text-amber-400' : 'text-slate-400'}`}>
                {isForecastBreach
                  ? `YES (≤ ${lookaheadSeconds}s)`
                  : `NO (> ${lookaheadSeconds}s or none)`}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Decision Flow Resolution */}
        <div className="bg-slate-950/60 rounded-lg p-3.5 border border-slate-800/80">
          <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center justify-between">
            <span>State Resolution Tree</span>
            <span className="text-slate-500 font-mono">_resolve_state()</span>
          </div>

          <div className="space-y-2 text-xs">
            {/* 1. Threshold Check */}
            <div className="flex items-start gap-2 bg-slate-900/60 p-2 rounded border border-slate-800">
              <div className="mt-0.5">
                {isOver ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-500" />
                )}
              </div>
              <div className="flex-1">
                <div className="text-slate-200 font-medium">
                  1. Reactive Count Check
                </div>
                <div className="text-slate-400 text-[11px] font-mono">
                  count ({currentCount}) {isOver ? '>' : '≤'} threshold ({threshold})
                  {isOver && ` → sustain: ${Math.round(breachDuration)}s / ${sustainSeconds}s`}
                </div>
              </div>
            </div>

            {/* 2. Active Breach Check */}
            <div className="flex items-start gap-2 bg-slate-900/60 p-2 rounded border border-slate-800">
              <div className="mt-0.5">
                {isSustained ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-rose-500" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-500" />
                )}
              </div>
              <div className="flex-1">
                <div className="text-slate-200 font-medium">
                  2. Sustain Condition (Active Breach)
                </div>
                <div className="text-slate-400 text-[11px] font-mono">
                  breach_duration ({Math.round(breachDuration)}s) {isSustained ? '≥' : '<'} sustain_seconds ({sustainSeconds}s)
                  {isSustained && ' → ACTIVE_BREACH!'}
                </div>
              </div>
            </div>

            {/* 3. Predictive Breach Check */}
            <div className="flex items-start gap-2 bg-slate-900/60 p-2 rounded border border-slate-800">
              <div className="mt-0.5">
                {isForecastBreach ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-500" />
                )}
              </div>
              <div className="flex-1">
                <div className="text-slate-200 font-medium">
                  3. Predictive Lookahead Forecast
                </div>
                <div className="text-slate-400 text-[11px] font-mono">
                  forecast ({regression.secondsToCross !== null ? `${Math.round(regression.secondsToCross)}s` : 'null'}){' '}
                  {isForecastBreach ? '≤' : '>'} lookahead ({lookaheadSeconds}s)
                  {isForecastBreach && !isSustained && ' → PREDICTED_BREACH!'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
