import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
  Cell,
  Area,
} from 'recharts';
import {
  TrendingDown,
  TrendingUp,
  Minus,
  Activity,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Sliders,
  History,
  Plus,
  RefreshCw,
  Download,
  Info,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  BarChart2,
  Gauge,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  AlertEvent,
  Reading,
  MonitoringSession,
  SessionMovingAveragePoint,
  StabilityTrendStatus,
} from '../types';

interface AlertFrequencyMovingAverageProps {
  currentEvents?: AlertEvent[];
  currentFullHistory?: Reading[];
  threshold?: number;
}

type MovingAverageType = 'SMA' | 'EMA' | 'WMA';
type FrequencyMetric = 'total_alerts' | 'alerts_per_min' | 'active_breaches';

export interface PresetScenario {
  id: string;
  name: string;
  description: string;
  trajectory: 'improving' | 'degrading' | 'cyclic';
  sessions: MonitoringSession[];
}

// Realistic multi-session presets demonstrating distinct stability trajectories
const PRESET_SCENARIOS: Record<string, PresetScenario> = {
  improving: {
    id: 'improving',
    name: 'Optimization Lifecycle (Improving Trend 🟢)',
    description: '12 progressive releases from v1.0 to v2.3 showing reduction in alert frequency after caching & dual-engine queue stabilization.',
    trajectory: 'improving',
    sessions: [
      {
        id: 'sess-imp-01',
        sessionNumber: 1,
        name: 'Sprint 38 (v1.0.0 Initial Rollout)',
        timestamp: Date.now() / 1000 - 86400 * 22,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 7,
        predictedBreaches: 6,
        totalAlerts: 13,
        alertFrequencyPerMin: 0.43,
        maxQueueDepth: 18,
        avgQueueDepth: 9.4,
        environmentTag: 'v1.0.0',
        notes: 'Unthrottled surges causing frequent threshold breaches.',
      },
      {
        id: 'sess-imp-02',
        sessionNumber: 2,
        name: 'Sprint 39 (v1.0.1 Hotfix)',
        timestamp: Date.now() / 1000 - 86400 * 20,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 6,
        predictedBreaches: 5,
        totalAlerts: 11,
        alertFrequencyPerMin: 0.37,
        maxQueueDepth: 16,
        avgQueueDepth: 8.8,
        environmentTag: 'v1.0.1',
        notes: 'Minor backoff adjustments; sustained load still tripping alarms.',
      },
      {
        id: 'sess-imp-03',
        sessionNumber: 3,
        name: 'Sprint 40 (v1.1.0 Connection Pool)',
        timestamp: Date.now() / 1000 - 86400 * 18,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 5,
        predictedBreaches: 6,
        totalAlerts: 11,
        alertFrequencyPerMin: 0.37,
        maxQueueDepth: 14,
        avgQueueDepth: 7.9,
        environmentTag: 'v1.1.0',
        notes: 'Connection pool doubled; reduced sudden backlog pileups.',
      },
      {
        id: 'sess-imp-04',
        sessionNumber: 4,
        name: 'Sprint 41 (v1.2.0 Predictive Engine Alpha)',
        timestamp: Date.now() / 1000 - 86400 * 16,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 4,
        predictedBreaches: 5,
        totalAlerts: 9,
        alertFrequencyPerMin: 0.30,
        maxQueueDepth: 13,
        avgQueueDepth: 7.2,
        environmentTag: 'v1.2.0',
        notes: 'Predictive linear regression alert lead time introduced.',
      },
      {
        id: 'sess-imp-05',
        sessionNumber: 5,
        name: 'Sprint 42 (v1.2.1 Trend Damping)',
        timestamp: Date.now() / 1000 - 86400 * 14,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 3,
        predictedBreaches: 5,
        totalAlerts: 8,
        alertFrequencyPerMin: 0.27,
        maxQueueDepth: 12,
        avgQueueDepth: 6.8,
        environmentTag: 'v1.2.1',
        notes: 'Hysteresis dampening reduced false trigger oscillations.',
      },
      {
        id: 'sess-imp-06',
        sessionNumber: 6,
        name: 'Sprint 43 (v1.3.0 Redis Queue Cache)',
        timestamp: Date.now() / 1000 - 86400 * 12,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 2,
        predictedBreaches: 4,
        totalAlerts: 6,
        alertFrequencyPerMin: 0.20,
        maxQueueDepth: 11,
        avgQueueDepth: 5.9,
        environmentTag: 'v1.3.0',
        notes: 'In-memory queue layer smoothed out worker latency.',
      },
      {
        id: 'sess-imp-07',
        sessionNumber: 7,
        name: 'Sprint 44 (v1.3.2 Anti-Flapping Cooldown)',
        timestamp: Date.now() / 1000 - 86400 * 10,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 2,
        predictedBreaches: 3,
        totalAlerts: 5,
        alertFrequencyPerMin: 0.17,
        maxQueueDepth: 10,
        avgQueueDepth: 5.4,
        environmentTag: 'v1.3.2',
        notes: 'Cooldown window suppressed noisy transient alarms.',
      },
      {
        id: 'sess-imp-08',
        sessionNumber: 8,
        name: 'Sprint 45 (v2.0.0 Dual-Engine GA)',
        timestamp: Date.now() / 1000 - 86400 * 8,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 1,
        predictedBreaches: 3,
        totalAlerts: 4,
        alertFrequencyPerMin: 0.13,
        maxQueueDepth: 9,
        avgQueueDepth: 4.8,
        environmentTag: 'v2.0.0',
        notes: 'Full dual-engine production rollout with pre-emptive scaling.',
      },
      {
        id: 'sess-imp-09',
        sessionNumber: 9,
        name: 'Sprint 46 (v2.1.0 Autoscaler Tuning)',
        timestamp: Date.now() / 1000 - 86400 * 6,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 1,
        predictedBreaches: 2,
        totalAlerts: 3,
        alertFrequencyPerMin: 0.10,
        maxQueueDepth: 8,
        avgQueueDepth: 4.2,
        environmentTag: 'v2.1.0',
        notes: 'Horizontal pod autoscaler scales on predicted breaches.',
      },
      {
        id: 'sess-imp-10',
        sessionNumber: 10,
        name: 'Sprint 47 (v2.2.0 Steady State)',
        timestamp: Date.now() / 1000 - 86400 * 4,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 0,
        predictedBreaches: 2,
        totalAlerts: 2,
        alertFrequencyPerMin: 0.07,
        maxQueueDepth: 7,
        avgQueueDepth: 3.8,
        environmentTag: 'v2.2.0',
        notes: 'Zero active breaches observed across 30-minute stress cycle.',
      },
      {
        id: 'sess-imp-11',
        sessionNumber: 11,
        name: 'Sprint 48 (v2.2.4 Capacity Expansion)',
        timestamp: Date.now() / 1000 - 86400 * 2,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 0,
        predictedBreaches: 1,
        totalAlerts: 1,
        alertFrequencyPerMin: 0.03,
        maxQueueDepth: 6,
        avgQueueDepth: 3.5,
        environmentTag: 'v2.2.4',
        notes: 'Worker nodes expanded; queue stabilized under threshold.',
      },
      {
        id: 'sess-imp-12',
        sessionNumber: 12,
        name: 'Sprint 49 (v2.3.0 Optimized SLA)',
        timestamp: Date.now() / 1000,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 0,
        predictedBreaches: 1,
        totalAlerts: 1,
        alertFrequencyPerMin: 0.03,
        maxQueueDepth: 6,
        avgQueueDepth: 3.2,
        environmentTag: 'v2.3.0',
        notes: 'System reached target SLA budget (< 2 alerts/session).',
      },
    ],
  },
  degrading: {
    id: 'degrading',
    name: 'Memory Leak & Backlog Accumulation (Degrading Trend 🔴)',
    description: '10 sequential operational shifts showing gradual system degradation as worker degradation triggers escalating alert volume.',
    trajectory: 'degrading',
    sessions: [
      {
        id: 'sess-deg-01',
        sessionNumber: 1,
        name: 'Shift 1: Cold Boot / Normal State',
        timestamp: Date.now() / 1000 - 86400 * 9,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 0,
        predictedBreaches: 1,
        totalAlerts: 1,
        alertFrequencyPerMin: 0.03,
        maxQueueDepth: 5,
        avgQueueDepth: 3.1,
        environmentTag: 'Shift #1',
        notes: 'Optimal baseline right after worker restart.',
      },
      {
        id: 'sess-deg-02',
        sessionNumber: 2,
        name: 'Shift 2: Steady Influx',
        timestamp: Date.now() / 1000 - 86400 * 8,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 0,
        predictedBreaches: 2,
        totalAlerts: 2,
        alertFrequencyPerMin: 0.07,
        maxQueueDepth: 6,
        avgQueueDepth: 3.6,
        environmentTag: 'Shift #2',
        notes: 'Normal operations with slight predicted warning.',
      },
      {
        id: 'sess-deg-03',
        sessionNumber: 3,
        name: 'Shift 3: Initial Memory Pressure',
        timestamp: Date.now() / 1000 - 86400 * 7,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 1,
        predictedBreaches: 2,
        totalAlerts: 3,
        alertFrequencyPerMin: 0.10,
        maxQueueDepth: 8,
        avgQueueDepth: 4.5,
        environmentTag: 'Shift #3',
        notes: 'Garbage collection latency pauses worker consumer threads.',
      },
      {
        id: 'sess-deg-04',
        sessionNumber: 4,
        name: 'Shift 4: Slow Worker Drain',
        timestamp: Date.now() / 1000 - 86400 * 6,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 2,
        predictedBreaches: 3,
        totalAlerts: 5,
        alertFrequencyPerMin: 0.17,
        maxQueueDepth: 10,
        avgQueueDepth: 5.8,
        environmentTag: 'Shift #4',
        notes: 'Queue processing throughput begins slipping behind arrival rate.',
      },
      {
        id: 'sess-deg-05',
        sessionNumber: 5,
        name: 'Shift 5: Intermediate Bottleneck',
        timestamp: Date.now() / 1000 - 86400 * 5,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 3,
        predictedBreaches: 4,
        totalAlerts: 7,
        alertFrequencyPerMin: 0.23,
        maxQueueDepth: 12,
        avgQueueDepth: 6.9,
        environmentTag: 'Shift #5',
        notes: 'Database pool contention amplifies queue wait duration.',
      },
      {
        id: 'sess-deg-06',
        sessionNumber: 6,
        name: 'Shift 6: Threshold Penetration',
        timestamp: Date.now() / 1000 - 86400 * 4,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 4,
        predictedBreaches: 4,
        totalAlerts: 8,
        alertFrequencyPerMin: 0.27,
        maxQueueDepth: 13,
        avgQueueDepth: 7.7,
        environmentTag: 'Shift #6',
        notes: 'Multiple sustained breaches exceed 120s cooldown limits.',
      },
      {
        id: 'sess-deg-07',
        sessionNumber: 7,
        name: 'Shift 7: Accelerated Instability',
        timestamp: Date.now() / 1000 - 86400 * 3,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 5,
        predictedBreaches: 5,
        totalAlerts: 10,
        alertFrequencyPerMin: 0.33,
        maxQueueDepth: 15,
        avgQueueDepth: 8.9,
        environmentTag: 'Shift #7',
        notes: 'Cascade of warnings and active SLA violations.',
      },
      {
        id: 'sess-deg-08',
        sessionNumber: 8,
        name: 'Shift 8: Severe Backlog Pileup',
        timestamp: Date.now() / 1000 - 86400 * 2,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 6,
        predictedBreaches: 6,
        totalAlerts: 12,
        alertFrequencyPerMin: 0.40,
        maxQueueDepth: 17,
        avgQueueDepth: 10.2,
        environmentTag: 'Shift #8',
        notes: 'Moving average crosses critical tolerance threshold line.',
      },
      {
        id: 'sess-deg-09',
        sessionNumber: 9,
        name: 'Shift 9: Near-Saturation',
        timestamp: Date.now() / 1000 - 86400 * 1,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 8,
        predictedBreaches: 6,
        totalAlerts: 14,
        alertFrequencyPerMin: 0.47,
        maxQueueDepth: 19,
        avgQueueDepth: 11.5,
        environmentTag: 'Shift #9',
        notes: 'Workers running at 98% memory capacity.',
      },
      {
        id: 'sess-deg-10',
        sessionNumber: 10,
        name: 'Shift 10: Critical Saturation Spike',
        timestamp: Date.now() / 1000,
        durationSeconds: 1800,
        totalSamples: 60,
        activeBreaches: 9,
        predictedBreaches: 7,
        totalAlerts: 16,
        alertFrequencyPerMin: 0.53,
        maxQueueDepth: 22,
        avgQueueDepth: 13.1,
        environmentTag: 'Shift #10',
        notes: 'High alert frequency requires emergency restart / intervention.',
      },
    ],
  },
  cyclic: {
    id: 'cyclic',
    name: 'Diurnal Traffic Oscillations (Cyclic / Fluctuating 🟡)',
    description: '12 daily simulation windows alternating between low overnight traffic and high-volume midday spikes.',
    trajectory: 'cyclic',
    sessions: [
      { id: 'sess-cyc-01', sessionNumber: 1, name: 'Day 1: Low Night Window', timestamp: Date.now() / 1000 - 86400 * 11, durationSeconds: 1800, totalSamples: 60, activeBreaches: 1, predictedBreaches: 2, totalAlerts: 3, alertFrequencyPerMin: 0.10, maxQueueDepth: 7, avgQueueDepth: 3.5, environmentTag: 'Day 1 Night' },
      { id: 'sess-cyc-02', sessionNumber: 2, name: 'Day 1: Peak Rush Hour', timestamp: Date.now() / 1000 - 86400 * 10, durationSeconds: 1800, totalSamples: 60, activeBreaches: 5, predictedBreaches: 5, totalAlerts: 10, alertFrequencyPerMin: 0.33, maxQueueDepth: 15, avgQueueDepth: 8.9, environmentTag: 'Day 1 Peak' },
      { id: 'sess-cyc-03', sessionNumber: 3, name: 'Day 2: Low Night Window', timestamp: Date.now() / 1000 - 86400 * 9, durationSeconds: 1800, totalSamples: 60, activeBreaches: 1, predictedBreaches: 1, totalAlerts: 2, alertFrequencyPerMin: 0.07, maxQueueDepth: 6, avgQueueDepth: 3.2, environmentTag: 'Day 2 Night' },
      { id: 'sess-cyc-04', sessionNumber: 4, name: 'Day 2: Peak Rush Hour', timestamp: Date.now() / 1000 - 86400 * 8, durationSeconds: 1800, totalSamples: 60, activeBreaches: 4, predictedBreaches: 5, totalAlerts: 9, alertFrequencyPerMin: 0.30, maxQueueDepth: 14, avgQueueDepth: 8.2, environmentTag: 'Day 2 Peak' },
      { id: 'sess-cyc-05', sessionNumber: 5, name: 'Day 3: Low Night Window', timestamp: Date.now() / 1000 - 86400 * 7, durationSeconds: 1800, totalSamples: 60, activeBreaches: 0, predictedBreaches: 2, totalAlerts: 2, alertFrequencyPerMin: 0.07, maxQueueDepth: 5, avgQueueDepth: 3.0, environmentTag: 'Day 3 Night' },
      { id: 'sess-cyc-06', sessionNumber: 6, name: 'Day 3: Peak Rush Hour', timestamp: Date.now() / 1000 - 86400 * 6, durationSeconds: 1800, totalSamples: 60, activeBreaches: 4, predictedBreaches: 4, totalAlerts: 8, alertFrequencyPerMin: 0.27, maxQueueDepth: 13, avgQueueDepth: 7.9, environmentTag: 'Day 3 Peak' },
      { id: 'sess-cyc-07', sessionNumber: 7, name: 'Day 4: Low Night Window', timestamp: Date.now() / 1000 - 86400 * 5, durationSeconds: 1800, totalSamples: 60, activeBreaches: 1, predictedBreaches: 2, totalAlerts: 3, alertFrequencyPerMin: 0.10, maxQueueDepth: 6, avgQueueDepth: 3.4, environmentTag: 'Day 4 Night' },
      { id: 'sess-cyc-08', sessionNumber: 8, name: 'Day 4: Peak Rush Hour', timestamp: Date.now() / 1000 - 86400 * 4, durationSeconds: 1800, totalSamples: 60, activeBreaches: 3, predictedBreaches: 5, totalAlerts: 8, alertFrequencyPerMin: 0.27, maxQueueDepth: 13, avgQueueDepth: 7.8, environmentTag: 'Day 4 Peak' },
      { id: 'sess-cyc-09', sessionNumber: 9, name: 'Day 5: Low Night Window', timestamp: Date.now() / 1000 - 86400 * 3, durationSeconds: 1800, totalSamples: 60, activeBreaches: 0, predictedBreaches: 2, totalAlerts: 2, alertFrequencyPerMin: 0.07, maxQueueDepth: 5, avgQueueDepth: 2.9, environmentTag: 'Day 5 Night' },
      { id: 'sess-cyc-10', sessionNumber: 10, name: 'Day 5: Peak Rush Hour', timestamp: Date.now() / 1000 - 86400 * 2, durationSeconds: 1800, totalSamples: 60, activeBreaches: 3, predictedBreaches: 4, totalAlerts: 7, alertFrequencyPerMin: 0.23, maxQueueDepth: 12, avgQueueDepth: 7.4, environmentTag: 'Day 5 Peak' },
      { id: 'sess-cyc-11', sessionNumber: 11, name: 'Day 6: Low Weekend Window', timestamp: Date.now() / 1000 - 86400 * 1, durationSeconds: 1800, totalSamples: 60, activeBreaches: 0, predictedBreaches: 1, totalAlerts: 1, alertFrequencyPerMin: 0.03, maxQueueDepth: 5, avgQueueDepth: 2.7, environmentTag: 'Day 6 Wknd' },
      { id: 'sess-cyc-12', sessionNumber: 12, name: 'Day 6: Modest Weekend Peak', timestamp: Date.now() / 1000, durationSeconds: 1800, totalSamples: 60, activeBreaches: 2, predictedBreaches: 3, totalAlerts: 5, alertFrequencyPerMin: 0.17, maxQueueDepth: 10, avgQueueDepth: 5.5, environmentTag: 'Day 6 Peak' },
    ],
  },
};

export const AlertFrequencyMovingAverage: React.FC<AlertFrequencyMovingAverageProps> = ({
  currentEvents = [],
  currentFullHistory = [],
  threshold = 7,
}) => {
  // Active sessions dataset
  const [selectedPresetId, setSelectedPresetId] = useState<string>('improving');
  const [sessions, setSessions] = useState<MonitoringSession[]>(
    PRESET_SCENARIOS.improving.sessions
  );

  // Moving Average Configuration
  const [windowSize, setWindowSize] = useState<number>(3);
  const [maType, setMaType] = useState<MovingAverageType>('SMA');
  const [metric, setMetric] = useState<FrequencyMetric>('total_alerts');
  const [alertBudgetThreshold, setAlertBudgetThreshold] = useState<number>(3); // Max target acceptable alerts/session
  const [selectedSession, setSelectedSession] = useState<MonitoringSession | null>(null);

  // Toast / feedback message
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  // Show notification helper
  const notify = (msg: string) => {
    setFeedbackNotice(msg);
    setTimeout(() => setFeedbackNotice(null), 3500);
  };

  // Switch preset scenario
  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    if (PRESET_SCENARIOS[presetId as keyof typeof PRESET_SCENARIOS]) {
      setSessions(PRESET_SCENARIOS[presetId as keyof typeof PRESET_SCENARIOS].sessions);
      setSelectedSession(null);
      notify(`Loaded ${PRESET_SCENARIOS[presetId as keyof typeof PRESET_SCENARIOS].name}`);
    }
  };

  // Convert current fullHistory and currentEvents into auto-chunked live sessions
  const handleChunkLiveHistoryToSessions = () => {
    if (currentFullHistory.length === 0) {
      notify('No current history available to slice. Ingest or generate samples first.');
      return;
    }

    const tMin = currentFullHistory[0].timestamp;
    const tMax = currentFullHistory[currentFullHistory.length - 1].timestamp;
    const totalSpan = tMax - tMin;

    // Slice history into 6 to 10 balanced continuous session windows
    const sessionCount = Math.max(4, Math.min(10, Math.floor(currentFullHistory.length / 15)));
    const sliceDuration = totalSpan > 0 ? totalSpan / sessionCount : 300;

    const generatedSessions: MonitoringSession[] = [];

    for (let i = 0; i < sessionCount; i++) {
      const sliceStart = tMin + i * sliceDuration;
      const sliceEnd = i === sessionCount - 1 ? tMax + 1 : sliceStart + sliceDuration;

      const sliceReadings = currentFullHistory.filter(
        r => r.timestamp >= sliceStart && r.timestamp < sliceEnd
      );
      const sliceEvents = currentEvents.filter(
        e => e.timestamp >= sliceStart && e.timestamp < sliceEnd
      );

      const activeBreaches = sliceEvents.filter(e => e.state === 'active_breach').length;
      const predictedBreaches = sliceEvents.filter(e => e.state === 'predicted_breach').length;
      const totalAlerts = sliceEvents.length;

      const counts = sliceReadings.map(r => r.count);
      const maxQueue = counts.length > 0 ? Math.max(...counts) : 0;
      const avgQueue = counts.length > 0 ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;

      const durMins = Math.max(0.5, sliceDuration / 60);

      generatedSessions.push({
        id: `sess-live-${i + 1}`,
        sessionNumber: i + 1,
        name: `Live Time-Slice #${i + 1} (${Math.round(sliceStart % 3600 / 60)}m - ${Math.round(sliceEnd % 3600 / 60)}m)`,
        timestamp: sliceStart,
        durationSeconds: Math.round(sliceDuration),
        totalSamples: sliceReadings.length,
        activeBreaches,
        predictedBreaches,
        totalAlerts,
        alertFrequencyPerMin: Number((totalAlerts / durMins).toFixed(2)),
        maxQueueDepth: maxQueue,
        avgQueueDepth: Number(avgQueue.toFixed(1)),
        environmentTag: 'Current Run',
        notes: `Extracted from live queue stream: ${sliceEvents.length} alert events captured.`,
      });
    }

    setSelectedPresetId('live_slices');
    setSessions(generatedSessions);
    setSelectedSession(null);
    notify(`Partitioned current queue history into ${generatedSessions.length} sequential sessions.`);
  };

  // Snapshot current active run as a new session appended to the list
  const handleSnapshotCurrentSession = () => {
    const activeBreaches = currentEvents.filter(e => e.state === 'active_breach').length;
    const predictedBreaches = currentEvents.filter(e => e.state === 'predicted_breach').length;
    const totalAlerts = currentEvents.length;

    const counts = currentFullHistory.map(r => r.count);
    const maxQueue = counts.length > 0 ? Math.max(...counts) : 0;
    const avgQueue = counts.length > 0 ? counts.reduce((a, b) => a + b, 0) / counts.length : 0;

    const durationSec = currentFullHistory.length > 1
      ? currentFullHistory[currentFullHistory.length - 1].timestamp - currentFullHistory[0].timestamp
      : 1800;

    const durMins = Math.max(0.5, durationSec / 60);

    const newSessionNumber = sessions.length + 1;
    const newSession: MonitoringSession = {
      id: `sess-snap-${Date.now()}`,
      sessionNumber: newSessionNumber,
      name: `Snapshot #${newSessionNumber} (Live Capture)`,
      timestamp: Date.now() / 1000,
      durationSeconds: Math.round(durationSec),
      totalSamples: currentFullHistory.length,
      activeBreaches,
      predictedBreaches,
      totalAlerts,
      alertFrequencyPerMin: Number((totalAlerts / durMins).toFixed(2)),
      maxQueueDepth: maxQueue,
      avgQueueDepth: Number(avgQueue.toFixed(1)),
      environmentTag: 'Snapshot',
      notes: `Captured at ${new Date().toLocaleTimeString()} with ${totalAlerts} total alerts.`,
    };

    setSessions(prev => [...prev, newSession]);
    setSelectedPresetId('custom');
    notify(`Saved Snapshot #${newSessionNumber} to session dataset.`);
  };

  // Compute Moving Average and stability metrics across all sessions
  const calculatedPoints = useMemo<SessionMovingAveragePoint[]>(() => {
    if (sessions.length === 0) return [];

    // Helper to get raw value based on metric
    const getMetricValue = (s: MonitoringSession): number => {
      switch (metric) {
        case 'total_alerts':
          return s.totalAlerts;
        case 'alerts_per_min':
          return s.alertFrequencyPerMin;
        case 'active_breaches':
          return s.activeBreaches;
      }
    };

    const points: SessionMovingAveragePoint[] = [];

    // EMA state tracker
    let previousEma = getMetricValue(sessions[0]);
    const alpha = 2 / (windowSize + 1);

    for (let i = 0; i < sessions.length; i++) {
      const sess = sessions[i];
      const val = getMetricValue(sess);

      // Determine moving average based on type
      let ma = 0;
      let windowValues: number[] = [];

      if (maType === 'SMA') {
        const startIdx = Math.max(0, i - windowSize + 1);
        windowValues = sessions.slice(startIdx, i + 1).map(getMetricValue);
        const sum = windowValues.reduce((acc, v) => acc + v, 0);
        ma = sum / windowValues.length;
      } else if (maType === 'EMA') {
        if (i === 0) {
          ma = val;
          previousEma = val;
        } else {
          ma = alpha * val + (1 - alpha) * previousEma;
          previousEma = ma;
        }
        const startIdx = Math.max(0, i - windowSize + 1);
        windowValues = sessions.slice(startIdx, i + 1).map(getMetricValue);
      } else if (maType === 'WMA') {
        // Linearly weighted moving average
        const startIdx = Math.max(0, i - windowSize + 1);
        const slice = sessions.slice(startIdx, i + 1).map(getMetricValue);
        let weightSum = 0;
        let weightedValSum = 0;
        slice.forEach((v, idx) => {
          const weight = idx + 1;
          weightSum += weight;
          weightedValSum += v * weight;
        });
        ma = weightedValSum / weightSum;
        windowValues = slice;
      }

      // Variance inside the window
      const mean = windowValues.reduce((a, b) => a + b, 0) / windowValues.length;
      const variance = windowValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / windowValues.length;

      // Trend calculation vs previous session's MA
      let trendStatus: StabilityTrendStatus = 'insufficient_data';
      let pctChange = 0;

      if (i > 0) {
        const prevMa = points[i - 1].movingAverage;
        if (prevMa > 0) {
          pctChange = ((ma - prevMa) / prevMa) * 100;
        } else {
          pctChange = ma > 0 ? 100 : 0;
        }

        // Less alerts = improving stability; more alerts = degrading stability
        if (pctChange <= -5) {
          trendStatus = 'improving';
        } else if (pctChange >= 5) {
          trendStatus = 'degrading';
        } else {
          trendStatus = 'stable';
        }
      } else {
        trendStatus = 'stable';
      }

      // Stability score (0 - 100): High score means low alert count and predictable behavior
      // 100 - (ma / alertBudgetThreshold) * 50 clamped
      const budgetRatio = alertBudgetThreshold > 0 ? ma / alertBudgetThreshold : 1;
      const stabilityScore = Math.max(5, Math.min(100, Math.round(100 - budgetRatio * 35 - Math.sqrt(variance) * 5)));

      points.push({
        sessionId: sess.id,
        sessionNumber: sess.sessionNumber,
        sessionName: sess.name,
        timestamp: sess.timestamp,
        totalAlerts: sess.totalAlerts,
        activeBreaches: sess.activeBreaches,
        predictedBreaches: sess.predictedBreaches,
        alertFrequencyPerMin: sess.alertFrequencyPerMin,
        movingAverage: Number(ma.toFixed(2)),
        windowSize: Math.min(i + 1, windowSize),
        trendStatus,
        percentageChange: Number(pctChange.toFixed(1)),
        variance: Number(variance.toFixed(2)),
        stabilityScore,
      });
    }

    return points;
  }, [sessions, windowSize, maType, metric, alertBudgetThreshold]);

  // Overall Aggregate Stability Verdict
  const aggregateAnalysis = useMemo(() => {
    if (calculatedPoints.length === 0) {
      return {
        overallStatus: 'insufficient_data' as StabilityTrendStatus,
        totalSessions: 0,
        currentMa: 0,
        baselineMa: 0,
        overallChangePercent: 0,
        improvingSessionsCount: 0,
        degradingSessionsCount: 0,
        peakAlertSession: null as MonitoringSession | null,
        lowestAlertSession: null as MonitoringSession | null,
        stabilityScore: 50,
        slaComplianceRate: 0,
      };
    }

    const firstPt = calculatedPoints[0];
    const lastPt = calculatedPoints[calculatedPoints.length - 1];

    const baselineMa = firstPt.movingAverage;
    const currentMa = lastPt.movingAverage;

    let overallChangePercent = 0;
    if (baselineMa > 0) {
      overallChangePercent = Number((((currentMa - baselineMa) / baselineMa) * 100).toFixed(1));
    } else {
      overallChangePercent = currentMa > 0 ? 100 : 0;
    }

    let overallStatus: StabilityTrendStatus = 'stable';
    if (overallChangePercent <= -8) {
      overallStatus = 'improving';
    } else if (overallChangePercent >= 8) {
      overallStatus = 'degrading';
    } else {
      overallStatus = 'stable';
    }

    const improvingCount = calculatedPoints.filter(p => p.trendStatus === 'improving').length;
    const degradingCount = calculatedPoints.filter(p => p.trendStatus === 'degrading').length;

    // Peak alert session
    let peakAlertSession: MonitoringSession | null = null;
    let lowestAlertSession: MonitoringSession | null = null;
    let maxAlerts = -1;
    let minAlerts = Infinity;

    sessions.forEach(s => {
      if (s.totalAlerts > maxAlerts) {
        maxAlerts = s.totalAlerts;
        peakAlertSession = s;
      }
      if (s.totalAlerts < minAlerts) {
        minAlerts = s.totalAlerts;
        lowestAlertSession = s;
      }
    });

    // SLA compliance rate (% of sessions under alert budget)
    const compliantCount = sessions.filter(s => s.totalAlerts <= alertBudgetThreshold).length;
    const slaComplianceRate = Math.round((compliantCount / sessions.length) * 100);

    return {
      overallStatus,
      totalSessions: sessions.length,
      currentMa,
      baselineMa,
      overallChangePercent,
      improvingSessionsCount: improvingCount,
      degradingSessionsCount: degradingCount,
      peakAlertSession,
      lowestAlertSession,
      stabilityScore: lastPt.stabilityScore,
      slaComplianceRate,
    };
  }, [calculatedPoints, sessions, alertBudgetThreshold]);

  // Combined chart dataset
  const chartData = useMemo(() => {
    return sessions.map((sess, idx) => {
      const pt = calculatedPoints[idx];
      return {
        sessionName: sess.environmentTag ? `${sess.environmentTag}` : `Sess #${sess.sessionNumber}`,
        fullName: sess.name,
        sessionNumber: sess.sessionNumber,
        totalAlerts: sess.totalAlerts,
        activeBreaches: sess.activeBreaches,
        predictedBreaches: sess.predictedBreaches,
        alertsPerMin: sess.alertFrequencyPerMin,
        movingAverage: pt ? pt.movingAverage : 0,
        trendStatus: pt ? pt.trendStatus : 'stable',
        pctChange: pt ? pt.percentageChange : 0,
        stabilityScore: pt ? pt.stabilityScore : 50,
        budgetThreshold: alertBudgetThreshold,
        sessionId: sess.id,
      };
    });
  }, [sessions, calculatedPoints, alertBudgetThreshold]);

  // CSV export function
  const handleExportCSV = () => {
    const headers = [
      'Session Number',
      'Session Name',
      'Environment Tag',
      'Duration (s)',
      'Total Alerts',
      'Active Breaches',
      'Predicted Breaches',
      'Alerts Per Min',
      `Moving Average (${maType} ${windowSize}-period)`,
      'Trend Status',
      'Stability Score (0-100)',
      'Notes',
    ];

    const rows = sessions.map((s, idx) => {
      const pt = calculatedPoints[idx];
      return [
        s.sessionNumber,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.environmentTag || ''}"`,
        s.durationSeconds,
        s.totalAlerts,
        s.activeBreaches,
        s.predictedBreaches,
        s.alertFrequencyPerMin,
        pt ? pt.movingAverage : '',
        pt ? pt.trendStatus : '',
        pt ? pt.stabilityScore : '',
        `"${(s.notes || '').replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stability-moving-average-report-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify('Exported multi-session stability CSV.');
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-6">
      {/* Top Header & Overview */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Multi-Session Alert Frequency & Stability Moving Average
                <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {maType}-{windowSize} Windows
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Calculates rolling moving average ($SMA_k / EMA / WMA$) of alert frequencies over sequential runs to assess long-term system stability improvement or degradation.
              </p>
            </div>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleChunkLiveHistoryToSessions}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            title="Convert current live queue timeline into time-sliced continuous sessions"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>Slice Live History ({currentFullHistory.length} pts)</span>
          </button>

          <button
            onClick={handleSnapshotCurrentSession}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition"
            title="Save current live monitor state as a snapshot session"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Snapshot Current Run</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Export session dataset and calculated moving average points"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedbackNotice && (
        <div className="px-3.5 py-2 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>{feedbackNotice}</span>
          </div>
          <button onClick={() => setFeedbackNotice(null)} className="text-indigo-400 hover:text-white font-bold">×</button>
        </div>
      )}

      {/* Preset Trajectory Selector Bar */}
      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mr-1">
          <History className="w-3.5 h-3.5 text-slate-500" />
          Test Trajectory Presets:
        </span>

        {Object.values(PRESET_SCENARIOS).map(preset => {
          const isSelected = selectedPresetId === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() => handleSelectPreset(preset.id)}
              className={`text-xs px-3 py-1.5 rounded-md font-medium transition flex items-center gap-1.5 ${
                isSelected
                  ? preset.trajectory === 'improving'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : preset.trajectory === 'degrading'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                  : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-slate-700/60'
              }`}
            >
              {preset.trajectory === 'improving' && <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />}
              {preset.trajectory === 'degrading' && <TrendingUp className="w-3.5 h-3.5 text-rose-400" />}
              {preset.trajectory === 'cyclic' && <Minus className="w-3.5 h-3.5 text-amber-400" />}
              <span>{preset.name}</span>
            </button>
          );
        })}

        {selectedPresetId === 'live_slices' && (
          <span className="text-xs px-2.5 py-1 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" />
            Live History Slices ({sessions.length} sessions)
          </span>
        )}

        {selectedPresetId === 'custom' && (
          <span className="text-xs px-2.5 py-1 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/40 font-semibold flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Custom User Sessions ({sessions.length} sessions)
          </span>
        )}
      </div>

      {/* Aggregate Stability KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: System Stability Status */}
        <div className={`p-4 rounded-xl border backdrop-blur-sm transition-all ${
          aggregateAnalysis.overallStatus === 'improving'
            ? 'bg-emerald-950/20 border-emerald-500/30'
            : aggregateAnalysis.overallStatus === 'degrading'
            ? 'bg-rose-950/20 border-rose-500/30'
            : 'bg-amber-950/20 border-amber-500/30'
        }`}>
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">System Stability Trend</span>
            {aggregateAnalysis.overallStatus === 'improving' ? (
              <span className="flex items-center gap-0.5 text-emerald-400 font-semibold">
                <TrendingDown className="w-4 h-4" /> Improving
              </span>
            ) : aggregateAnalysis.overallStatus === 'degrading' ? (
              <span className="flex items-center gap-0.5 text-rose-400 font-semibold">
                <TrendingUp className="w-4 h-4" /> Degrading
              </span>
            ) : (
              <span className="flex items-center gap-0.5 text-amber-400 font-semibold">
                <Minus className="w-4 h-4" /> Steady / Plateau
              </span>
            )}
          </div>
          <div className="text-2xl font-black text-white flex items-center gap-2">
            {aggregateAnalysis.overallStatus === 'improving' && (
              <span className="text-emerald-400">IMPROVING 🟢</span>
            )}
            {aggregateAnalysis.overallStatus === 'degrading' && (
              <span className="text-rose-400">DEGRADING 🔴</span>
            )}
            {aggregateAnalysis.overallStatus === 'stable' && (
              <span className="text-amber-400">STEADY 🟡</span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
            {aggregateAnalysis.overallChangePercent <= 0 ? (
              <span className="text-emerald-400 font-mono font-bold flex items-center">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {Math.abs(aggregateAnalysis.overallChangePercent)}%
              </span>
            ) : (
              <span className="text-rose-400 font-mono font-bold flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{aggregateAnalysis.overallChangePercent}%
              </span>
            )}
            <span>alert frequency change across {aggregateAnalysis.totalSessions} sessions</span>
          </p>
        </div>

        {/* Card 2: Current Rolling Moving Average */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Current Moving Average ({maType}-{windowSize})</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono flex items-baseline gap-2">
            <span>{aggregateAnalysis.currentMa}</span>
            <span className="text-xs font-normal text-slate-400">
              {metric === 'total_alerts' ? 'alerts/session' : metric === 'alerts_per_min' ? 'alerts/min' : 'breaches/session'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
            <span>Initial baseline: <strong className="text-slate-300 font-mono">{aggregateAnalysis.baselineMa}</strong></span>
            <span>Budget SLA: <strong className="text-indigo-400 font-mono">&le; {alertBudgetThreshold}</strong></span>
          </div>
        </div>

        {/* Card 3: Overall Stability Index Score */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Stability Health Index</span>
            <Gauge className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono flex items-center gap-2">
            <span>{aggregateAnalysis.stabilityScore}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">/ 100</span>
          </div>
          {/* Visual Mini Progress Bar */}
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                aggregateAnalysis.stabilityScore >= 80
                  ? 'bg-emerald-500'
                  : aggregateAnalysis.stabilityScore >= 50
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${aggregateAnalysis.stabilityScore}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            {aggregateAnalysis.stabilityScore >= 80 ? 'High stability resilience' : aggregateAnalysis.stabilityScore >= 50 ? 'Moderate queue volatility' : 'Critical failure propensity'}
          </p>
        </div>

        {/* Card 4: SLA Budget Compliance */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">SLA Budget Compliance</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono flex items-baseline gap-2">
            <span>{aggregateAnalysis.slaComplianceRate}%</span>
            <span className="text-xs text-slate-400 font-normal">of sessions</span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Peak failure session: <span className="text-rose-300 font-medium">#{aggregateAnalysis.peakAlertSession?.sessionNumber || 0} ({aggregateAnalysis.peakAlertSession?.totalAlerts || 0} alerts)</span>
          </p>
        </div>
      </div>

      {/* Interactive Controls & Parameters Panel */}
      <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Moving Average Formula & Evaluation Controls
            </h3>
          </div>

          <div className="text-xs text-slate-400">
            Current mathematical model: <span className="text-indigo-300 font-mono font-medium">{maType}</span> with sliding window <span className="text-indigo-300 font-mono font-medium">k = {windowSize} sessions</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {/* Control 1: Window Size */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Window Size ($k$ sessions):</span>
              <span className="text-xs font-mono font-bold text-indigo-400">{windowSize} sessions</span>
            </label>
            <div className="flex items-center gap-1.5">
              {[2, 3, 5, 7].map(size => (
                <button
                  key={size}
                  onClick={() => setWindowSize(size)}
                  className={`flex-1 py-1 text-xs rounded-md font-mono transition ${
                    windowSize === size
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  k={size}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">Larger $k$ filters out noise; smaller $k$ reacts rapidly to spikes.</p>
          </div>

          {/* Control 2: Moving Average Formula */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              Moving Average Algorithm:
            </label>
            <div className="grid grid-cols-3 gap-1">
              {(['SMA', 'EMA', 'WMA'] as MovingAverageType[]).map(t => (
                <button
                  key={t}
                  onClick={() => setMaType(t)}
                  className={`py-1 text-xs rounded-md font-mono font-semibold transition ${
                    maType === t
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {maType === 'SMA' && 'Simple Moving Average (equal weights).'}
              {maType === 'EMA' && 'Exponential (α = 2/(k+1) weights recent sessions higher).'}
              {maType === 'WMA' && 'Linearly Weighted Moving Average.'}
            </p>
          </div>

          {/* Control 3: Frequency Metric */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              Alert Metric Tracked:
            </label>
            <select
              value={metric}
              onChange={e => setMetric(e.target.value as FrequencyMetric)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
            >
              <option value="total_alerts">Total Alerts (Predicted + Active)</option>
              <option value="alerts_per_min">Normalized Rate (Alerts / Minute)</option>
              <option value="active_breaches">Critical Active Breaches Only</option>
            </select>
            <p className="text-[11px] text-slate-500">Evaluates either raw volume or normalized intensity.</p>
          </div>

          {/* Control 4: Alert Budget / SLA Reference Target */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>SLA Alert Budget Target:</span>
              <span className="text-xs font-mono font-bold text-amber-400">&le; {alertBudgetThreshold}</span>
            </label>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={alertBudgetThreshold}
              onChange={e => setAlertBudgetThreshold(Number(e.target.value))}
              className="w-full accent-indigo-500 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">Maximum acceptable alerts/session for compliance.</p>
          </div>
        </div>
      </div>

      {/* Main Recharts Composed Moving Average Visualization */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
            <h3 className="text-sm font-bold text-white">
              Alert Frequency vs. {maType}-{windowSize} Moving Average Trajectory
            </h3>
          </div>

          {/* Legend Badges */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-3 h-3 rounded-sm bg-indigo-500/80 inline-block" />
              <span>Session Alerts (Bars)</span>
            </span>
            <span className="flex items-center gap-1.5 text-cyan-300 font-semibold">
              <span className="w-3 h-0.5 bg-cyan-400 inline-block shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <span>{maType} Moving Average (Cyan Line)</span>
            </span>
            <span className="flex items-center gap-1.5 text-amber-400">
              <span className="w-3 h-0.5 bg-amber-400 border-b border-dashed inline-block" />
              <span>Target SLA Budget (&le;{alertBudgetThreshold})</span>
            </span>
          </div>
        </div>

        {/* Responsive Chart Container */}
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 15, right: 20, left: -10, bottom: 25 }}
            >
              <defs>
                {/* Area Gradient for Moving Average fill */}
                <linearGradient id="maFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                </linearGradient>
                {/* Bar Gradient */}
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#4338ca" stopOpacity={0.4} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />

              <XAxis
                dataKey="sessionName"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={40}
              />

              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                domain={[0, 'auto']}
                allowDecimals={true}
              />

              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-2xl text-xs space-y-1.5 min-w-[220px]">
                      <div className="font-bold text-white border-b border-slate-800 pb-1 flex items-center justify-between">
                        <span>{data.fullName}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          Sess #{data.sessionNumber}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-300">
                        <span className="text-slate-400">Total Alerts Fired:</span>
                        <span className="font-bold text-white font-mono">{data.totalAlerts}</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-300">
                        <span className="text-slate-400">Critical Active Breaches:</span>
                        <span className="font-bold text-rose-400 font-mono">{data.activeBreaches}</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-300">
                        <span className="text-slate-400">Predicted Warnings:</span>
                        <span className="font-bold text-amber-400 font-mono">{data.predictedBreaches}</span>
                      </div>

                      <div className="flex items-center justify-between text-slate-300">
                        <span className="text-slate-400">Frequency Rate:</span>
                        <span className="font-mono text-cyan-300">{data.alertsPerMin} alerts/min</span>
                      </div>

                      <div className="border-t border-slate-800 pt-1.5 flex items-center justify-between">
                        <span className="text-cyan-400 font-semibold">{maType}-{windowSize} Moving Avg:</span>
                        <span className="font-bold text-cyan-300 font-mono text-sm">{data.movingAverage}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Delta vs Prior:</span>
                        <span className={`font-mono font-bold ${
                          data.pctChange < 0
                            ? 'text-emerald-400'
                            : data.pctChange > 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}>
                          {data.pctChange > 0 ? `+${data.pctChange}%` : `${data.pctChange}%`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Stability Verdict:</span>
                        <span className={`font-semibold capitalize ${
                          data.trendStatus === 'improving'
                            ? 'text-emerald-400'
                            : data.trendStatus === 'degrading'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}>
                          {data.trendStatus}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />

              {/* Target SLA Reference Line */}
              <ReferenceLine
                y={alertBudgetThreshold}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: `SLA Budget: ${alertBudgetThreshold}`,
                  fill: '#f59e0b',
                  fontSize: 10,
                  position: 'insideTopRight',
                }}
              />

              {/* Shaded Area below moving average */}
              <Area
                type="monotone"
                dataKey="movingAverage"
                stroke="none"
                fill="url(#maFill)"
              />

              {/* Bars for individual session alerts */}
              <Bar
                dataKey={metric === 'total_alerts' ? 'totalAlerts' : metric === 'alerts_per_min' ? 'alertsPerMin' : 'activeBreaches'}
                name="Session Alert Count"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              >
                {chartData.map((entry, index) => {
                  const val = metric === 'total_alerts' ? entry.totalAlerts : metric === 'alerts_per_min' ? entry.alertsPerMin : entry.activeBreaches;
                  const isBreach = val > alertBudgetThreshold;
                  return (
                    <Cell
                      key={`bar-${index}`}
                      fill={isBreach ? '#e11d48' : '#6366f1'}
                      fillOpacity={0.85}
                    />
                  );
                })}
              </Bar>

              {/* Moving Average Line */}
              <Line
                type="monotone"
                dataKey="movingAverage"
                stroke="#06b6d4"
                strokeWidth={3}
                dot={{ r: 4, fill: '#0891b2', stroke: '#cffafe', strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: '#22d3ee', stroke: '#ffffff', strokeWidth: 2 }}
                name={`${maType} Moving Average`}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-400 mt-2 px-1 gap-2">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-500" />
            <span>
              Red bars indicate sessions exceeding SLA alert budget (&gt; {alertBudgetThreshold}). The cyan line illustrates the smoothed directional momentum.
            </span>
          </div>

          <div className="font-mono text-[11px] text-slate-500">
            Formula: {maType === 'SMA' ? `SMA = (1/${windowSize}) Σ f_i` : maType === 'EMA' ? `EMA = α·f_t + (1-α)·EMA_{t-1}` : `WMA = Σ (w_i · f_i) / Σ w_i`}
          </div>
        </div>
      </div>

      {/* Sequential Session Audit Table & Detailed Inspector */}
      <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            Sequential Session Stability Ledger ({sessions.length} recorded runs)
          </h3>
          <span className="text-[11px] text-slate-400">Click any session row to inspect run notes and parameters</span>
        </div>

        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-xs text-left text-slate-300">
            <thead className="text-[11px] uppercase bg-slate-900/90 text-slate-400 sticky top-0 border-b border-slate-800 z-10">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Session Name / Tag</th>
                <th className="px-3 py-2 text-right">Total Alerts</th>
                <th className="px-3 py-2 text-right">Active / Pred</th>
                <th className="px-3 py-2 text-right">Freq (alerts/min)</th>
                <th className="px-3 py-2 text-right font-mono text-cyan-300">{maType}-{windowSize} MA</th>
                <th className="px-3 py-2 text-center">Trend Status</th>
                <th className="px-3 py-2 text-right">Stability Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {sessions.map((sess, idx) => {
                const pt = calculatedPoints[idx];
                const isSelected = selectedSession?.id === sess.id;
                const isOverBudget = sess.totalAlerts > alertBudgetThreshold;

                return (
                  <tr
                    key={sess.id}
                    onClick={() => setSelectedSession(sess)}
                    className={`cursor-pointer transition hover:bg-slate-800/60 ${
                      isSelected ? 'bg-indigo-950/40 border-l-2 border-indigo-500' : ''
                    }`}
                  >
                    <td className="px-3 py-2 text-slate-400">#{sess.sessionNumber}</td>
                    <td className="px-3 py-2 font-sans font-medium text-white flex items-center gap-1.5">
                      <span>{sess.name}</span>
                      {sess.environmentTag && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                          {sess.environmentTag}
                        </span>
                      )}
                    </td>
                    <td className={`px-3 py-2 text-right font-bold ${isOverBudget ? 'text-rose-400' : 'text-slate-200'}`}>
                      {sess.totalAlerts}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-400">
                      <span className="text-rose-400 font-semibold">{sess.activeBreaches}</span>
                      {' / '}
                      <span className="text-amber-400">{sess.predictedBreaches}</span>
                    </td>
                    <td className="px-3 py-2 text-right text-slate-300">
                      {sess.alertFrequencyPerMin}/m
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-cyan-300">
                      {pt ? pt.movingAverage : '-'}
                    </td>
                    <td className="px-3 py-2 text-center font-sans">
                      {pt?.trendStatus === 'improving' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <TrendingDown className="w-2.5 h-2.5" /> Improving
                        </span>
                      )}
                      {pt?.trendStatus === 'degrading' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          <TrendingUp className="w-2.5 h-2.5" /> Degrading
                        </span>
                      )}
                      {pt?.trendStatus === 'stable' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                          <Minus className="w-2.5 h-2.5" /> Stable
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">
                      <span className={
                        (pt?.stabilityScore || 0) >= 80 ? 'text-emerald-400' : (pt?.stabilityScore || 0) >= 50 ? 'text-amber-400' : 'text-rose-400'
                      }>
                        {pt?.stabilityScore || 50}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selected Session Detail Card */}
        {selectedSession && (
          <div className="mt-3 p-3.5 rounded-lg bg-indigo-950/30 border border-indigo-500/30 text-xs space-y-2">
            <div className="flex items-center justify-between text-indigo-300 font-semibold border-b border-indigo-500/20 pb-1.5">
              <span className="flex items-center gap-1.5">
                <Info className="w-4 h-4 text-indigo-400" />
                Session Drilldown: {selectedSession.name}
              </span>
              <button
                onClick={() => setSelectedSession(null)}
                className="text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-300 pt-1">
              <div>
                <span className="text-slate-400 block text-[11px]">Duration:</span>
                <span className="font-mono font-medium">{Math.round(selectedSession.durationSeconds / 60)} minutes ({selectedSession.durationSeconds}s)</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Samples Ingested:</span>
                <span className="font-mono font-medium">{selectedSession.totalSamples} readings</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Max / Avg Queue:</span>
                <span className="font-mono font-medium">{selectedSession.maxQueueDepth} / {selectedSession.avgQueueDepth}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">SLA Status:</span>
                <span className={`font-semibold ${selectedSession.totalAlerts <= alertBudgetThreshold ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {selectedSession.totalAlerts <= alertBudgetThreshold ? 'Within Budget SLA' : 'Exceeded Budget SLA'}
                </span>
              </div>
            </div>
            {selectedSession.notes && (
              <div className="text-[11px] text-slate-300 italic pt-1 border-t border-indigo-500/20">
                "{selectedSession.notes}"
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
