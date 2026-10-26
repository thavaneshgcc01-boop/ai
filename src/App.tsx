import React, { useState, useEffect, useRef, useCallback } from 'react';
import { QueueAlertMonitor } from './lib/queueMonitor';
import { AlertState, Reading, MonitorConfig, AlertEvent, RegressionDetails } from './types';
import { Header } from './components/Header';
import { StatusBanner } from './components/StatusBanner';
import { QueueChart } from './components/QueueChart';
import { HistoricalQueueChart } from './components/HistoricalQueueChart';
import { SimulationControls } from './components/SimulationControls';
import { RegressionInspector } from './components/RegressionInspector';
import { ParameterPanel } from './components/ParameterPanel';
import { AlertLog } from './components/AlertLog';
import { CodeExportModal } from './components/CodeExportModal';
import { BenchmarkSuite } from './components/BenchmarkSuite';
import { IntegrationPanel } from './components/IntegrationPanel';
import { StudentPhaseReportModal } from './components/StudentPhaseReportModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TestRunnerPanel } from './components/TestRunnerPanel';
import { AlertHeatmapChart } from './components/AlertHeatmapChart';
import { AlertFrequencyMovingAverage } from './components/AlertFrequencyMovingAverage';
import { BreachPerformanceSummaryCard } from './components/BreachPerformanceSummaryCard';
import { AnomalyScoreIndicator } from './components/AnomalyScoreIndicator';

const DEFAULT_CONFIG: MonitorConfig = {
  threshold: 8,
  sustain_seconds: 120.0,
  window_seconds: 300.0,
  min_samples_for_forecast: 4,
  lookahead_seconds: 180.0,
  hysteresis_count: 1,
  cooldown_seconds: 30,
  weighted_decay: false,
};

export default function App() {
  const [config, setConfig] = useState<MonitorConfig>(DEFAULT_CONFIG);
  const [history, setHistory] = useState<Reading[]>([]);
  const [fullHistory, setFullHistory] = useState<Reading[]>([]);
  const [state, setState] = useState<AlertState>('normal');
  const [breachStart, setBreachStart] = useState<number | null>(null);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationSpeed, setSimulationSpeed] = useState<number>(1);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState<boolean>(false);
  const [isPhaseReportOpen, setIsPhaseReportOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'historical' | 'live' | 'benchmarks' | 'integrations' | 'tests' | 'combined' | 'stability'>('historical');

  // Reference to QueueAlertMonitor instance
  const monitorRef = useRef<QueueAlertMonitor | null>(null);

  // Initialize monitor instance with alert handler
  const initMonitor = useCallback((cfg: MonitorConfig) => {
    const handleAlert = (
      newState: AlertState,
      info: {
        count: number;
        threshold: number;
        forecast_seconds: number | null;
        previousState: AlertState;
      }
    ) => {
      let message = '';
      if (newState === 'predicted_breach') {
        const sec = info.forecast_seconds !== null ? Math.round(info.forecast_seconds) : 0;
        message = `⚠️ PREDICTED BREACH — queue trending toward threshold in ~${sec}s (currently ${info.count})`;
      } else if (newState === 'active_breach') {
        message = `🚨 ACTIVE BREACH — waiting count ${info.count} has been over ${info.threshold} for sustain period`;
      } else {
        message = '✅ Back to normal — waiting count within safe operating threshold';
      }

      const newEvent: AlertEvent = {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now() / 1000,
        state: newState,
        previousState: info.previousState,
        count: info.count,
        threshold: info.threshold,
        forecast_seconds: info.forecast_seconds,
        message,
      };

      setEvents(prev => [newEvent, ...prev]);
    };

    const monitor = new QueueAlertMonitor(cfg, handleAlert);
    monitorRef.current = monitor;
    return monitor;
  }, []);

  // Sync state from monitor to React state
  const syncState = useCallback(() => {
    if (!monitorRef.current) return;
    const mon = monitorRef.current;
    setHistory(mon.getHistory());
    setState(mon.getState());
    setBreachStart(mon.getBreachStart());
  }, []);

  // Helper to load rich synthetic historical sequences
  const loadSequence = useCallback((
    counts: number[],
    intervalSeconds: number = 30,
    startTimeOffsetSeconds?: number
  ) => {
    const recordedEvents: AlertEvent[] = [];
    const recordedHistory: Reading[] = [];

    const handleAlert = (
      newState: AlertState,
      info: {
        count: number;
        threshold: number;
        forecast_seconds: number | null;
        previousState: AlertState;
      }
    ) => {
      let message = '';
      if (newState === 'predicted_breach') {
        const sec = info.forecast_seconds !== null ? Math.round(info.forecast_seconds) : 0;
        message = `⚠️ PREDICTED BREACH — queue trending toward threshold in ~${sec}s (count: ${info.count})`;
      } else if (newState === 'active_breach') {
        message = `🚨 ACTIVE BREACH — waiting count ${info.count} exceeded threshold ${info.threshold} for sustain period`;
      } else {
        message = '✅ Back to normal — waiting count returned below threshold';
      }

      // We associate the event with current simulation timestamp
      const currentReadingTime = recordedHistory.length > 0
        ? recordedHistory[recordedHistory.length - 1].timestamp
        : Date.now() / 1000;

      const newEvent: AlertEvent = {
        id: `${currentReadingTime}-${Math.random()}`,
        timestamp: currentReadingTime,
        state: newState,
        previousState: info.previousState,
        count: info.count,
        threshold: info.threshold,
        forecast_seconds: info.forecast_seconds,
        message,
      };

      recordedEvents.push(newEvent);
    };

    const monitor = new QueueAlertMonitor(config, handleAlert);
    monitorRef.current = monitor;

    const offset = startTimeOffsetSeconds ?? (counts.length * intervalSeconds);
    const t0 = Math.floor(Date.now() / 1000) - offset;

    counts.forEach((c, i) => {
      const ts = t0 + i * intervalSeconds;
      recordedHistory.push({ timestamp: ts, count: c });
      monitor.ingest(c, ts);
    });

    setFullHistory(recordedHistory);
    setEvents(recordedEvents.reverse());
    syncState();
  }, [config, syncState]);

  // Load rich initial scenario on first mount (spanning ~45 minutes with 2 breach cycles)
  useEffect(() => {
    const initialCounts = [
      3, 3, 4, 3, 4, 4, 3,
      // Surge 1: Triggers predicted breach then active breach
      5, 6, 7, 8, 9, 10, 11, 10, 9, 8,
      // Drain down
      7, 5, 4, 3, 3, 3, 4, 3, 4,
      // Surge 2: Triggers predicted breach then active breach
      5, 6, 7, 8, 9, 10, 10, 9, 8, 6,
      // Return to normal
      5, 4, 3, 4, 3, 4, 4, 5
    ];

    loadSequence(initialCounts, 30, initialCounts.length * 30);
  }, [loadSequence]);

  // Function to load 2-hour realistic dataset with 4 breach events
  const handleGenerateSampleHistory = () => {
    setIsSimulating(false);
    // 2 hours = 120 minutes = 240 readings at 30s intervals
    const counts: number[] = [];

    // Phase 1 (0 - 25m): Low steady queue
    for (let i = 0; i < 50; i++) {
      counts.push(Math.floor(2 + Math.random() * 3));
    }

    // Phase 2 (25m - 45m): Morning peak surge (predicted & active breach)
    const surge1 = [4, 5, 6, 7, 8, 9, 10, 11, 12, 11, 10, 10, 9, 8, 7, 5, 4];
    surge1.forEach(c => counts.push(c));

    // Phase 3 (45m - 70m): Moderate traffic
    for (let i = 0; i < 50; i++) {
      counts.push(Math.floor(3 + Math.random() * 3));
    }

    // Phase 4 (70m - 90m): Afternoon rapid spike (predicted & active breach)
    const surge2 = [4, 5, 6, 7, 8, 9, 10, 11, 10, 9, 8, 7, 5, 4, 3];
    surge2.forEach(c => counts.push(c));

    // Phase 5 (90m - 120m): Stabilization
    for (let i = 0; i < 60; i++) {
      counts.push(Math.floor(2 + Math.random() * 3));
    }

    loadSequence(counts, 30, counts.length * 30);
  };

  // Handle manual sample ingestion
  const handleIngest = (count: number, deltaSeconds: number = 30) => {
    if (!monitorRef.current) return;
    const last = monitorRef.current.getLastReading();
    const ts = last ? last.timestamp + deltaSeconds : Date.now() / 1000;
    monitorRef.current.ingest(count, ts);
    setFullHistory(prev => [...prev, { timestamp: ts, count }]);
    syncState();
  };

  // Run preset scenario
  const handleRunPreset = (counts: number[], intervalSeconds: number = 30) => {
    setIsSimulating(false);
    loadSequence(counts, intervalSeconds);
  };

  // Reset monitor
  const handleReset = () => {
    setIsSimulating(false);
    if (monitorRef.current) {
      monitorRef.current.reset();
    }
    setHistory([]);
    setFullHistory([]);
    setState('normal');
    setBreachStart(null);
    setEvents([]);
  };

  // Update configuration parameters
  const handleChangeConfig = (newCfg: Partial<MonitorConfig>) => {
    const updated = { ...config, ...newCfg };
    setConfig(updated);
    if (monitorRef.current) {
      monitorRef.current.updateConfig(updated);
      syncState();
    }
  };

  // Reset parameters to default
  const handleResetDefaults = () => {
    handleChangeConfig(DEFAULT_CONFIG);
  };

  // Export current history as CSV download
  const handleExportCSV = () => {
    if (!monitorRef.current) return;
    const csvData = monitorRef.current.exportHistoryToCSV();
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `queue-telemetry-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export current history as JSON download
  const handleExportJSON = () => {
    if (!monitorRef.current) return;
    const jsonData = monitorRef.current.exportHistoryToJSON();
    const blob = new Blob([jsonData], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `queue-telemetry-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import custom historical readings
  const handleImportReadings = (imported: Reading[]) => {
    if (imported.length === 0) return;
    setIsSimulating(false);
    const counts = imported.map(r => r.count);
    const interval = imported.length > 1
      ? Math.max(1, Math.round(imported[1].timestamp - imported[0].timestamp))
      : 30;
    loadSequence(counts, interval);
  };

  // Load benchmark scenario into live monitor workspace
  const handleLoadBenchmarkScenario = (readings: number[], intervalSeconds: number) => {
    setIsSimulating(false);
    loadSequence(readings, intervalSeconds);
    setActiveTab('live');
  };

  // Live simulation ticker
  useEffect(() => {
    if (!isSimulating) return;

    const intervalMs = Math.max(300, 1500 / simulationSpeed);
    const timer = setInterval(() => {
      if (!monitorRef.current) return;

      const lastReading = monitorRef.current.getLastReading();
      const lastCount = lastReading ? lastReading.count : 4;
      const lastTs = lastReading ? lastReading.timestamp : Date.now() / 1000;

      // Realistic queue arrival/service random walk with trends
      let delta = (Math.random() - 0.48) * 3;
      if (lastCount < 3) delta += 1.5;
      if (lastCount > 15) delta -= 2.0;

      const newCount = Math.max(0, Math.round(lastCount + delta));
      const newTs = lastTs + 30; // 30s per tick in simulation time

      monitorRef.current.ingest(newCount, newTs);
      setFullHistory(prev => [...prev, { timestamp: newTs, count: newCount }]);
      syncState();
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isSimulating, simulationSpeed, syncState]);

  // Compute live regression details for rendering
  const regressionDetails: RegressionDetails = monitorRef.current
    ? monitorRef.current.getRegressionDetails()
    : {
        ptsCount: 0,
        slope: 0,
        intercept: 0,
        currentProjected: 0,
        secondsToCross: null,
        den: 0,
        hasEnoughSamples: false,
        slopeDirection: 'insufficient_data',
      };

  const lastReading = history.length > 0 ? history[history.length - 1] : null;
  const currentTs = lastReading ? lastReading.timestamp : Date.now() / 1000;
  const breachDuration = breachStart !== null ? Math.max(0, currentTs - breachStart) : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Top Bar Header with View Tabs */}
      <Header
        state={state}
        onReset={handleReset}
        onOpenCode={() => setIsCodeModalOpen(true)}
        onOpenPhaseReport={() => setIsPhaseReportOpen(true)}
        isSimulating={isSimulating}
        onToggleSimulate={() => setIsSimulating(prev => !prev)}
        sampleCount={fullHistory.length}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* Main Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Status Callout Banner */}
        <StatusBanner
          state={state}
          lastReading={lastReading}
          threshold={config.threshold}
          sustainSeconds={config.sustain_seconds}
          lookaheadSeconds={config.lookahead_seconds}
          breachStart={breachStart}
          forecastSeconds={regressionDetails.secondsToCross}
          slope={regressionDetails.slope}
        />

        {/* Executive Workspace Summary: Breach Performance & Anomaly Score Indicator */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          <ErrorBoundary fallbackTitle="Breach Performance Summary Isolated">
            <BreachPerformanceSummaryCard
              events={events}
              fullHistory={fullHistory}
              threshold={config.threshold}
              sustainSeconds={config.sustain_seconds}
              currentState={state}
              breachStart={breachStart}
              className="h-full"
            />
          </ErrorBoundary>

          <ErrorBoundary fallbackTitle="Anomaly Score Indicator Isolated">
            <AnomalyScoreIndicator
              fullHistory={fullHistory}
              threshold={config.threshold}
              windowMinutes={10}
              className="h-full"
            />
          </ErrorBoundary>
        </div>

        {/* Combined Tab: Recharts Alert Occurrence Heatmap & Peak Failure Period Analyzer */}
        {activeTab === 'combined' && (
          <ErrorBoundary fallbackTitle="Alert Occurrence Heatmap Isolated">
            <AlertHeatmapChart
              events={events}
              fullHistory={fullHistory}
              threshold={config.threshold}
            />
          </ErrorBoundary>
        )}

        {/* Tab: Multi-Session Alert Frequency Moving Average & Stability Trend */}
        {(activeTab === 'stability' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Alert Frequency Moving Average Isolated">
            <AlertFrequencyMovingAverage
              currentEvents={events}
              currentFullHistory={fullHistory}
              threshold={config.threshold}
            />
          </ErrorBoundary>
        )}

        {/* Tab 1: Historical Queue Visualization */}
        {(activeTab === 'historical' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Historical Queue Visualizer Isolated">
            <HistoricalQueueChart
              fullHistory={fullHistory}
              events={events}
              threshold={config.threshold}
              onGenerateSampleHistory={handleGenerateSampleHistory}
            />
          </ErrorBoundary>
        )}

        {/* Tab 2: Live Trajectory & Linear Regression Horizon */}
        {(activeTab === 'live' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Live Trajectory Monitor Isolated">
            <QueueChart
              history={history}
              threshold={config.threshold}
              sustainSeconds={config.sustain_seconds}
              windowSeconds={config.window_seconds}
              lookaheadSeconds={config.lookahead_seconds}
              state={state}
              breachStart={breachStart}
              regression={regressionDetails}
            />
          </ErrorBoundary>
        )}

        {/* Tab 3: Automated Benchmark & Stress Suite (60% Milestone) */}
        {(activeTab === 'benchmarks' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Stress Benchmark Engine Isolated">
            <BenchmarkSuite
              config={config}
              onLoadScenarioToMonitor={handleLoadBenchmarkScenario}
            />
          </ErrorBoundary>
        )}

        {/* Tab 4: Webhook Integrations & Telemetry Portability (60% Milestone) */}
        {(activeTab === 'integrations' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Webhook Dispatcher Subsystem Isolated">
            <IntegrationPanel
              currentState={state}
              currentCount={lastReading ? lastReading.count : 0}
              threshold={config.threshold}
              forecastSeconds={regressionDetails.secondsToCross}
              slope={regressionDetails.slope}
              onExportCSV={handleExportCSV}
              onExportJSON={handleExportJSON}
              onImportReadings={handleImportReadings}
            />
          </ErrorBoundary>
        )}

        {/* Tab 5: Automated Unit Testing & Resilience Suite (100% Full Project Completion) */}
        {(activeTab === 'tests' || activeTab === 'combined') && (
          <ErrorBoundary fallbackTitle="Unit Testing Harness Isolated">
            <TestRunnerPanel />
          </ErrorBoundary>
        )}

        {/* Two-Column Midsection: Regression Inspector & Simulation Controls (visible on live, historical, combined, stability) */}
        {(activeTab === 'live' || activeTab === 'historical' || activeTab === 'combined' || activeTab === 'stability') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RegressionInspector
              regression={regressionDetails}
              threshold={config.threshold}
              sustainSeconds={config.sustain_seconds}
              lookaheadSeconds={config.lookahead_seconds}
              minSamples={config.min_samples_for_forecast}
              currentCount={lastReading ? lastReading.count : 0}
              breachDuration={breachDuration}
              state={state}
            />

            <SimulationControls
              onIngest={handleIngest}
              onRunPreset={handleRunPreset}
              isSimulating={isSimulating}
              onToggleSimulate={() => setIsSimulating(prev => !prev)}
              simulationSpeed={simulationSpeed}
              onChangeSpeed={setSimulationSpeed}
              currentCount={lastReading ? lastReading.count : 5}
            />
          </div>
        )}

        {/* Configuration Parameter Sliders */}
        {(activeTab === 'live' || activeTab === 'historical' || activeTab === 'combined' || activeTab === 'stability') && (
          <ParameterPanel
            config={config}
            onChangeConfig={handleChangeConfig}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {/* Real-time Alert Log Dispatch Stream */}
        {(activeTab === 'live' || activeTab === 'historical' || activeTab === 'combined' || activeTab === 'stability') && (
          <AlertLog events={events} onClear={() => setEvents([])} />
        )}
      </main>

      {/* Code Export Modal */}
      <CodeExportModal
        isOpen={isCodeModalOpen}
        onClose={() => setIsCodeModalOpen(false)}
        config={config}
      />

      {/* Student Phase Report Modal */}
      <StudentPhaseReportModal
        isOpen={isPhaseReportOpen}
        onClose={() => setIsPhaseReportOpen(false)}
      />
    </div>
  );
}
