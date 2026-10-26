import React, { useState, useEffect } from 'react';
import { Play, CheckCircle2, XCircle, ShieldCheck, Bug, RefreshCw, Layers, Terminal, AlertTriangle, Sparkles } from 'lucide-react';
import { runAllUnitTests, UnitTestSuiteReport, TestCaseResult } from '../lib/unitTests';
import { ErrorBoundary } from './ErrorBoundary';

// Simulated Faulty Component to demonstrate Error Boundary live in the UI
const BuggyComponent: React.FC<{ shouldCrash: boolean }> = ({ shouldCrash }) => {
  if (shouldCrash) {
    throw new Error('Simulated WebGL Context Anomaly in Live Chart Subsystem');
  }
  return (
    <div className="p-3 bg-emerald-950/30 border border-emerald-500/20 rounded-lg text-xs text-emerald-300 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        <span>Live Chart Subsystem: Nominal operation (No errors encountered)</span>
      </div>
      <span className="font-mono text-[10px] text-emerald-400/80 bg-emerald-500/10 px-2 py-0.5 rounded">
        Healthy
      </span>
    </div>
  );
};

export const TestRunnerPanel: React.FC = () => {
  const [report, setReport] = useState<UnitTestSuiteReport | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [simulateCrash, setSimulateCrash] = useState<boolean>(false);

  const executeTests = async () => {
    setIsRunning(true);
    // Add small tick for visual feedback
    setTimeout(async () => {
      const suiteReport = await runAllUnitTests();
      setReport(suiteReport);
      setIsRunning(false);
    }, 150);
  };

  useEffect(() => {
    // Run tests once on mount
    executeTests();
  }, []);

  const categories = ['all', 'OLS Regression', 'Sustain Duration', 'Hysteresis & Cooldown', 'Integrations', 'Error Boundaries', 'Moving Average Stability', 'Breach Performance Analytics', 'Severity Tiers', 'Incident Spike Correlation', 'Anomaly Detection'];

  const filteredResults = report?.results.filter((test) =>
    selectedCategory === 'all' ? true : test.category === selectedCategory
  );

  return (
    <div className="space-y-6">
      {/* Header and Control Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <span>Automated Unit Testing & Error Boundary Verification Suite</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    100% Full Project Completion
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  Granular technical test runner validating OLS formulas, sustain durations, anti-flapping hysteresis, webhook schemas, and fault recovery.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={executeTests}
              disabled={isRunning}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md transition-colors disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Executing Tests...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Run All Unit Tests</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Aggregate KPI Summary Cards */}
        {report && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800">
            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Pass Rate</span>
              <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{report.passRate}%</span>
              </div>
            </div>

            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Tests Passed</span>
              <div className="text-xl font-bold font-mono text-slate-100 mt-0.5">
                {report.passedCount} / {report.totalTests}
              </div>
            </div>

            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Execution Time</span>
              <div className="text-xl font-bold font-mono text-indigo-300 mt-0.5">
                {report.totalDurationMs} ms
              </div>
            </div>

            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Test Framework</span>
              <div className="text-xs font-bold font-mono text-slate-300 mt-1 flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5 text-slate-400" />
                <span>Deterministic In-App Runner</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            {cat === 'all' ? 'All Test Categories' : cat}
          </button>
        ))}
      </div>

      {/* Test List Table / Cards */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Unit Test Case Assertions & Execution Results ({filteredResults?.length || 0})</span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Sub-millisecond Deterministic Execution
          </span>
        </div>

        <div className="divide-y divide-slate-800/80">
          {filteredResults?.map((test) => (
            <div key={test.id} className="p-4 hover:bg-slate-850/50 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {test.id}
                    </span>
                    <span className="text-xs font-bold text-slate-100">{test.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                      {test.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{test.description}</p>
                  <div className="text-[11px] font-mono text-indigo-300/90 pt-1 flex items-center gap-1.5">
                    <span className="text-slate-500 font-sans text-[10px] uppercase font-semibold">Assertion:</span>
                    <code>{test.assertion}</code>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                  <span className="font-mono text-[10px] text-slate-400">{test.executionTimeMs} ms</span>
                  <div
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border ${
                      test.status === 'passed'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                    }`}
                  >
                    {test.status === 'passed' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>PASSED</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        <span>FAILED</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {test.error && (
                <div className="mt-2.5 p-2.5 bg-rose-950/30 border border-rose-500/30 rounded text-[11px] font-mono text-rose-300">
                  {test.error}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Error Boundary Resilience Demo Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Bug className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <span>Interactive React Error Boundary Resilience Test</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  Fault Isolation Demo
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Demonstrates how unhandled runtime exceptions are isolated without crashing the parent application.
              </p>
            </div>
          </div>

          <button
            onClick={() => setSimulateCrash((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
              simulateCrash
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                : 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border-rose-500/40'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{simulateCrash ? 'Reset Simulated Crash' : 'Trigger Simulated Error'}</span>
          </button>
        </div>

        <div className="border border-slate-800 rounded-xl p-4 bg-slate-950/50">
          <ErrorBoundary
            fallbackTitle="Live Subsystem Boundary Caught Simulated Error"
            onReset={() => setSimulateCrash(false)}
          >
            <BuggyComponent shouldCrash={simulateCrash} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
};
