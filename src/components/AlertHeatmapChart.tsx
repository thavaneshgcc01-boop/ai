import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  Cell,
  BarChart,
  Bar,
  Line,
  CartesianGrid,
  Legend,
  ReferenceArea,
  ReferenceLine,
  ComposedChart,
  Area,
} from 'recharts';
import { AlertEvent, Reading } from '../types';
import {
  Flame,
  AlertTriangle,
  AlertOctagon,
  Clock,
  BarChart3,
  Grid,
  Filter,
  Info,
  ShieldAlert,
  Zap,
  TrendingUp,
  Sparkles,
  ArrowRight,
  Maximize2,
} from 'lucide-react';

interface AlertHeatmapChartProps {
  events: AlertEvent[];
  fullHistory: Reading[];
  threshold: number;
}

type BucketInterval = '1m' | '2m' | '5m' | '10m';
type ViewMode = 'both' | 'matrix' | 'timeline';
type SeverityFilter = 'all' | 'active_only' | 'predicted_only';

interface TimeBucket {
  id: string;
  index: number;
  startTime: number;
  endTime: number;
  timeLabel: string;
  activeBreaches: number;
  predictedBreaches: number;
  totalAlerts: number;
  maxQueueDepth: number;
  avgQueueDepth: number;
  isPeakFailure: boolean;
  failureScore: number;
}

const CATEGORIES = [
  '⚡ Queue Over-Threshold',
  '⚠️ Predicted Breach',
  '🚨 Active Breach',
] as const;

export const AlertHeatmapChart: React.FC<AlertHeatmapChartProps> = ({
  events,
  fullHistory,
  threshold,
}) => {
  const [bucketInterval, setBucketInterval] = useState<BucketInterval>('2m');
  const [viewMode, setViewMode] = useState<ViewMode>('both');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [selectedBucket, setSelectedBucket] = useState<TimeBucket | null>(null);

  // Interval in seconds
  const intervalSeconds = useMemo(() => {
    switch (bucketInterval) {
      case '1m': return 60;
      case '2m': return 120;
      case '5m': return 300;
      case '10m': return 600;
    }
  }, [bucketInterval]);

  // Compute time bounds from readings and events
  const { minTime, maxTime } = useMemo(() => {
    let minT = Infinity;
    let maxT = -Infinity;

    if (fullHistory.length > 0) {
      minT = Math.min(minT, fullHistory[0].timestamp);
      maxT = Math.max(maxT, fullHistory[fullHistory.length - 1].timestamp);
    }
    if (events.length > 0) {
      minT = Math.min(minT, Math.min(...events.map(e => e.timestamp)));
      maxT = Math.max(maxT, Math.max(...events.map(e => e.timestamp)));
    }

    if (minT === Infinity || maxT === -Infinity || minT >= maxT) {
      const now = Date.now() / 1000;
      minT = now - 1800;
      maxT = now;
    }

    // Align minTime to bucket boundary
    const alignedMin = Math.floor(minT / intervalSeconds) * intervalSeconds;
    const alignedMax = Math.ceil(maxT / intervalSeconds) * intervalSeconds;
    return { minTime: alignedMin, maxTime: Math.max(alignedMax, alignedMin + intervalSeconds * 4) };
  }, [fullHistory, events, intervalSeconds]);

  // Generate continuous time buckets
  const buckets = useMemo<TimeBucket[]>(() => {
    const list: TimeBucket[] = [];
    const count = Math.min(60, Math.max(4, Math.ceil((maxTime - minTime) / intervalSeconds)));

    for (let i = 0; i < count; i++) {
      const bStart = minTime + i * intervalSeconds;
      const bEnd = bStart + intervalSeconds;

      const dateStart = new Date(bStart * 1000);
      const timeLabel = dateStart.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

      // Find events falling inside bucket
      const bucketEvents = events.filter(e => e.timestamp >= bStart && e.timestamp < bEnd);
      const activeCount = bucketEvents.filter(e => e.state === 'active_breach').length;
      const predictedCount = bucketEvents.filter(e => e.state === 'predicted_breach').length;

      // Find readings in bucket for max queue depth & threshold exceedance
      const bucketReadings = fullHistory.filter(r => r.timestamp >= bStart && r.timestamp < bEnd);
      const maxQueue = bucketReadings.length > 0 ? Math.max(...bucketReadings.map(r => r.count)) : 0;
      const avgQueue = bucketReadings.length > 0
        ? bucketReadings.reduce((acc, cur) => acc + cur.count, 0) / bucketReadings.length
        : 0;

      // Calculate composite failure score (Active breaches weighted 3x, predicted 1.5x, high backlog)
      const overThresholdCount = bucketReadings.filter(r => r.count >= threshold).length;
      const failureScore = activeCount * 4 + predictedCount * 2 + (maxQueue > threshold ? 1 : 0);

      list.push({
        id: `bucket-${i}`,
        index: i,
        startTime: bStart,
        endTime: bEnd,
        timeLabel,
        activeBreaches: activeCount,
        predictedBreaches: predictedCount,
        totalAlerts: activeCount + predictedCount,
        maxQueueDepth: maxQueue,
        avgQueueDepth: Number(avgQueue.toFixed(1)),
        isPeakFailure: false, // will mark in second pass
        failureScore,
      });
    }

    // Determine max alerts and mark peak failure period
    const maxAlerts = Math.max(...list.map(b => b.totalAlerts), 0);
    const maxFailureScore = Math.max(...list.map(b => b.failureScore), 0);

    return list.map(b => ({
      ...b,
      isPeakFailure:
        (maxAlerts > 0 && b.totalAlerts === maxAlerts) ||
        (maxAlerts === 0 && maxFailureScore > 0 && b.failureScore === maxFailureScore),
    }));
  }, [minTime, maxTime, intervalSeconds, events, fullHistory, threshold]);

  // Aggregate Peak Failure Statistics
  const stats = useMemo(() => {
    const totalActive = events.filter(e => e.state === 'active_breach').length;
    const totalPredicted = events.filter(e => e.state === 'predicted_breach').length;
    const totalEvents = events.length;

    const peakBuckets = buckets.filter(b => b.isPeakFailure);
    const primaryPeak = peakBuckets[0] || null;
    const maxAlertsInSingleBucket = Math.max(...buckets.map(b => b.totalAlerts), 0);

    return {
      totalActive,
      totalPredicted,
      totalEvents,
      primaryPeak,
      maxAlertsInSingleBucket,
      peakFailureCount: peakBuckets.length,
    };
  }, [events, buckets]);

  // Heatmap Matrix Scatter Data for Recharts
  const heatmapScatterData = useMemo(() => {
    const data: Array<{
      timeIndex: number;
      timeLabel: string;
      category: string;
      categoryIndex: number;
      count: number;
      maxQueue: number;
      isPeak: boolean;
      bucket: TimeBucket;
    }> = [];

    buckets.forEach(b => {
      // Row 0: Over-Threshold count or elevated load
      const overThresholdFlag = b.maxQueueDepth >= threshold ? 1 : (b.maxQueueDepth >= threshold * 0.75 ? 0.5 : 0);
      if (severityFilter === 'all') {
        data.push({
          timeIndex: b.index,
          timeLabel: b.timeLabel,
          category: CATEGORIES[0],
          categoryIndex: 0,
          count: overThresholdFlag,
          maxQueue: b.maxQueueDepth,
          isPeak: b.isPeakFailure,
          bucket: b,
        });
      }

      // Row 1: Predicted Breaches
      if (severityFilter === 'all' || severityFilter === 'predicted_only') {
        data.push({
          timeIndex: b.index,
          timeLabel: b.timeLabel,
          category: CATEGORIES[1],
          categoryIndex: 1,
          count: b.predictedBreaches,
          maxQueue: b.maxQueueDepth,
          isPeak: b.isPeakFailure && b.predictedBreaches > 0,
          bucket: b,
        });
      }

      // Row 2: Active Breaches
      if (severityFilter === 'all' || severityFilter === 'active_only') {
        data.push({
          timeIndex: b.index,
          timeLabel: b.timeLabel,
          category: CATEGORIES[2],
          categoryIndex: 2,
          count: b.activeBreaches,
          maxQueue: b.maxQueueDepth,
          isPeak: b.isPeakFailure && b.activeBreaches > 0,
          bucket: b,
        });
      }
    });

    return data;
  }, [buckets, severityFilter, threshold]);

  // Color resolver for 2D Heatmap cells
  const getCellFillColor = (categoryIndex: number, count: number, isPeak: boolean) => {
    if (count === 0) return '#1e293b'; // slate-800 dormant cell

    if (categoryIndex === 2) {
      // Active Breach (Red scale)
      if (isPeak) return '#ef4444'; // glowing red
      if (count >= 3) return '#dc2626';
      if (count === 2) return '#e11d48';
      return '#f43f5e';
    }

    if (categoryIndex === 1) {
      // Predicted Breach (Amber scale)
      if (isPeak) return '#f59e0b';
      if (count >= 3) return '#d97706';
      if (count === 2) return '#f59e0b';
      return '#fbbf24';
    }

    // Elevated Load / Threshold (Violet scale)
    if (count >= 1) return '#8b5cf6';
    return '#6366f1';
  };

  // Custom cell renderer for Scatter heatmap
  const renderHeatmapCell = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload) return null;

    const count = payload.count;
    const isPeak = payload.isPeak;
    const catIndex = payload.categoryIndex;
    const fillColor = getCellFillColor(catIndex, count, isPeak);

    const cellWidth = Math.max(16, Math.min(36, 680 / Math.max(10, buckets.length)));
    const cellHeight = 28;
    const x = cx - cellWidth / 2;
    const y = cy - cellHeight / 2;

    const isHovered = selectedBucket?.id === payload.bucket.id;

    return (
      <g
        className="cursor-pointer transition-all duration-150"
        onClick={() => setSelectedBucket(payload.bucket)}
      >
        {/* Peak failure highlight halo */}
        {isPeak && count > 0 && (
          <rect
            x={x - 2}
            y={y - 2}
            width={cellWidth + 4}
            height={cellHeight + 4}
            rx={6}
            ry={6}
            fill="none"
            stroke="#f43f5e"
            strokeWidth={2}
            strokeDasharray="3 2"
            className="animate-pulse"
          />
        )}

        {/* Primary Cell */}
        <rect
          x={x}
          y={y}
          width={cellWidth}
          height={cellHeight}
          rx={4}
          ry={4}
          fill={fillColor}
          fillOpacity={count === 0 ? 0.35 : 0.95}
          stroke={isHovered ? '#38bdf8' : isPeak ? '#fb7185' : count > 0 ? '#ffffff33' : '#334155'}
          strokeWidth={isHovered ? 2 : 1}
        />

        {/* Numerical occurrence tag inside non-empty cells */}
        {count > 0 && cellWidth >= 20 && (
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fill="#ffffff"
            fontSize={cellWidth < 26 ? 10 : 11}
            fontWeight="bold"
            fontFamily="monospace"
            pointerEvents="none"
          >
            {count >= 1 ? count : ''}
          </text>
        )}
      </g>
    );
  };

  // Custom Heatmap Tooltip
  const CustomScatterTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const item = payload[0].payload;
    if (!item) return null;
    const b: TimeBucket = item.bucket;

    return (
      <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs max-w-xs z-50">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2 mb-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-100">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>Time Window: {b.timeLabel}</span>
          </div>
          {b.isPeakFailure && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold flex items-center gap-1">
              <Flame className="w-2.5 h-2.5 text-rose-400" /> PEAK
            </span>
          )}
        </div>

        <div className="space-y-1.5 text-slate-300">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Total Alerts Fired:</span>
            <span className="font-mono font-bold text-white bg-slate-800 px-1.5 py-0.2 rounded">
              {b.totalAlerts}
            </span>
          </div>
          <div className="flex justify-between items-center text-rose-300">
            <span className="flex items-center gap-1">
              <AlertOctagon className="w-3 h-3 text-rose-400" /> Active Breaches:
            </span>
            <span className="font-mono font-bold">{b.activeBreaches}</span>
          </div>
          <div className="flex justify-between items-center text-amber-300">
            <span className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-400" /> Predicted Breaches:
            </span>
            <span className="font-mono font-bold">{b.predictedBreaches}</span>
          </div>
          <div className="flex justify-between items-center text-indigo-300 border-t border-slate-800/80 pt-1">
            <span>Max Queue Backlog:</span>
            <span className="font-mono font-bold">
              {b.maxQueueDepth} items {b.maxQueueDepth >= threshold ? `(>${threshold} thr)` : ''}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-400">
            <span>Failure Risk Score:</span>
            <span className="font-mono font-bold text-slate-200">{b.failureScore} pts</span>
          </div>
        </div>
      </div>
    );
  };

  // Custom Timeline Bar/Area Tooltip
  const CustomTimelineTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    const bucket = buckets.find(b => b.timeLabel === label);

    return (
      <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs max-w-xs z-50">
        <div className="font-bold text-slate-100 flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
          <span>Bucket: {label}</span>
          {bucket?.isPeakFailure && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px]">
              Peak Failure
            </span>
          )}
        </div>
        <div className="space-y-1">
          {payload.map((p: any, idx: number) => (
            <div key={idx} className="flex justify-between items-center">
              <span className="flex items-center gap-1.5" style={{ color: p.color }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                {p.name}:
              </span>
              <span className="font-mono font-bold text-white">{p.value}</span>
            </div>
          ))}
          {bucket && (
            <div className="border-t border-slate-800 pt-1 mt-1 flex justify-between text-slate-400">
              <span>Max Queue Size:</span>
              <span className="font-mono font-semibold text-slate-200">{bucket.maxQueueDepth}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
              <Flame className="w-5 h-5 text-rose-400" />
            </span>
            <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              Alert Occurrence Heatmap & Peak Failure Analysis
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Recharts Engine
              </span>
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Temporal failure density matrix aggregating incident severity across continuous sliding time buckets.
          </p>
        </div>

        {/* Control toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Bucket granularity */}
          <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-lg border border-slate-800 text-xs">
            <span className="text-[11px] text-slate-400 px-1.5 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" /> Interval:
            </span>
            {(['1m', '2m', '5m', '10m'] as BucketInterval[]).map(interval => (
              <button
                key={interval}
                onClick={() => setBucketInterval(interval)}
                className={`px-2 py-1 rounded text-xs font-mono font-medium transition-colors ${
                  bucketInterval === interval
                    ? 'bg-indigo-600 text-white font-bold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {interval}
              </button>
            ))}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setViewMode('matrix')}
              className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="2D Matrix Heatmap"
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Matrix</span>
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Failure Histogram Timeline"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
            <button
              onClick={() => setViewMode('both')}
              className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'both'
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Dual Visualization"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Dual</span>
            </button>
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-lg border border-slate-800 text-xs">
            <span className="text-[11px] text-slate-400 px-1 flex items-center gap-1">
              <Filter className="w-3 h-3 text-slate-400" />
            </span>
            <select
              value={severityFilter}
              onChange={e => setSeverityFilter(e.target.value as SeverityFilter)}
              aria-label="Filter heatmap alert severity"
              className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer pr-1"
            >
              <option value="all" className="bg-slate-900 text-slate-200">All Severities</option>
              <option value="active_only" className="bg-slate-900 text-slate-200">Active Breaches Only</option>
              <option value="predicted_only" className="bg-slate-900 text-slate-200">Predicted Breaches Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Cards: Peak Failure Period at a Glance */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Card 1: Peak Failure Period */}
        <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-3.5 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 transform translate-x-2 -translate-y-2 w-16 h-16 bg-rose-500/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center justify-between text-xs text-rose-300 font-semibold mb-1">
            <span className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-400" /> Peak Failure Period
            </span>
            <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-[10px] font-mono">CRITICAL</span>
          </div>
          <div className="mt-1">
            <div className="text-xl font-bold font-mono text-white">
              {stats.primaryPeak ? stats.primaryPeak.timeLabel : 'No Peak Detected'}
            </div>
            <div className="text-[11px] text-rose-300/80 mt-0.5 flex items-center gap-1">
              <span>Max density: {stats.maxAlertsInSingleBucket} alerts / bucket</span>
            </div>
          </div>
        </div>

        {/* Card 2: Active Breaches */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5 text-rose-400">
              <AlertOctagon className="w-4 h-4" /> Active Breaches
            </span>
            <span className="font-mono text-[10px] text-slate-500">SUSTAINED</span>
          </div>
          <div className="mt-1">
            <div className="text-xl font-bold font-mono text-rose-400">
              {stats.totalActive}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Threshold &gt; {threshold} exceeded &ge; sustain window
            </div>
          </div>
        </div>

        {/* Card 3: Predicted Breaches */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5 text-amber-400">
              <AlertTriangle className="w-4 h-4" /> Proactive Warnings
            </span>
            <span className="font-mono text-[10px] text-slate-500">OLS HORIZON</span>
          </div>
          <div className="mt-1">
            <div className="text-xl font-bold font-mono text-amber-400">
              {stats.totalPredicted}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Identified before sustained threshold breach
            </div>
          </div>
        </div>

        {/* Card 4: Peak Backlog Intensity */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-1">
            <span className="flex items-center gap-1.5 text-indigo-400">
              <TrendingUp className="w-4 h-4" /> Max Queue Depth
            </span>
            <span className="font-mono text-[10px] text-slate-500">SPIKE PEAK</span>
          </div>
          <div className="mt-1">
            <div className="text-xl font-bold font-mono text-indigo-300">
              {stats.primaryPeak ? `${stats.primaryPeak.maxQueueDepth} items` : '0 items'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Across observed sliding window
            </div>
          </div>
        </div>
      </div>

      {/* Primary Visualization 1: 2D Matrix Heatmap (Recharts Scatter) */}
      {(viewMode === 'matrix' || viewMode === 'both') && (
        <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Grid className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-200">
                2D Alert Density Matrix Heatmap (Severity vs. Time Buckets)
              </h3>
            </div>
            {/* Color scale legend */}
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Intensity:</span>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-slate-800 border border-slate-700" />
                <span>0</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-amber-500/80" />
                <span>1 Alert</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-sm bg-rose-500/90" />
                <span>2-3 Alerts</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded-sm bg-rose-600 border border-rose-400 animate-pulse" />
                <span className="font-bold text-rose-300">Peak Failure</span>
              </div>
            </div>
          </div>

          <div className="w-full h-56 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart
                margin={{ top: 15, right: 25, bottom: 25, left: 140 }}
              >
                <XAxis
                  type="category"
                  dataKey="timeLabel"
                  name="Time Window"
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
                  interval={Math.max(0, Math.floor(buckets.length / 8))}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={{ stroke: '#334155' }}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  name="Severity Tier"
                  tick={{ fill: '#cbd5e1', fontSize: 11, fontWeight: 500 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                  width={140}
                />
                <ZAxis type="number" dataKey="count" range={[150, 400]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#475569' }}
                  content={<CustomScatterTooltip />}
                />
                <Scatter
                  data={heatmapScatterData}
                  shape={renderHeatmapCell}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Primary Visualization 2: Alert Frequency Histogram / Timeline (Recharts ComposedChart) */}
      {(viewMode === 'timeline' || viewMode === 'both') && (
        <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-200">
                Alert Occurrence Histogram & Backlog Superimposition
              </h3>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Active Breach
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Predicted Breach
              </span>
              <span className="flex items-center gap-1.5 text-indigo-400">
                <span className="w-2.5 h-1 bg-indigo-400 inline-block" /> Max Queue Depth
              </span>
            </div>
          </div>

          <div className="w-full h-56 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={buckets}
                margin={{ top: 15, right: 30, bottom: 20, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
                  interval={Math.max(0, Math.floor(buckets.length / 8))}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={{ stroke: '#334155' }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={{ stroke: '#334155' }}
                  allowDecimals={false}
                  label={{
                    value: 'Alert Count',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#64748b',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#818cf8', fontSize: 10 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={{ stroke: '#334155' }}
                  allowDecimals={false}
                  label={{
                    value: 'Queue Backlog',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#818cf8',
                    fontSize: 10,
                  }}
                />
                <Tooltip content={<CustomTimelineTooltip />} />

                {/* Highlight Peak Failure Area */}
                {stats.primaryPeak && (
                  <ReferenceLine
                    yAxisId="left"
                    x={stats.primaryPeak.timeLabel}
                    stroke="#f43f5e"
                    strokeDasharray="3 3"
                    strokeWidth={2}
                    label={{
                      value: '🔥 PEAK FAILURE',
                      position: 'top',
                      fill: '#fb7185',
                      fontSize: 10,
                      fontWeight: 'bold',
                    }}
                  />
                )}

                {/* Threshold Reference Line */}
                <ReferenceLine
                  yAxisId="right"
                  y={threshold}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  strokeOpacity={0.6}
                />

                {/* Stacked Alert Bars */}
                <Bar
                  yAxisId="left"
                  dataKey="activeBreaches"
                  name="Active Breaches"
                  stackId="alerts"
                  fill="#f43f5e"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="predictedBreaches"
                  name="Predicted Breaches"
                  stackId="alerts"
                  fill="#fbbf24"
                  radius={[3, 3, 0, 0]}
                />

                {/* Max Queue Depth Line Overlay */}
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="maxQueueDepth"
                  name="Max Queue Depth"
                  stroke="#818cf8"
                  strokeWidth={2}
                  dot={{ r: 2, fill: '#818cf8' }}
                  activeDot={{ r: 5, fill: '#a5b4fc', stroke: '#ffffff' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Selected Bucket Deep Dive Card */}
      {selectedBucket && (
        <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in duration-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-indigo-300">
                Selected Window: {selectedBucket.timeLabel}
              </span>
              {selectedBucket.isPeakFailure && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  Peak Failure Window
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              Active Breaches: <span className="font-mono text-rose-400 font-bold">{selectedBucket.activeBreaches}</span> |
              Predicted Breaches: <span className="font-mono text-amber-400 font-bold">{selectedBucket.predictedBreaches}</span> |
              Max Backlog: <span className="font-mono text-indigo-300 font-bold">{selectedBucket.maxQueueDepth} items</span> |
              Risk Score: <span className="font-mono text-slate-200 font-bold">{selectedBucket.failureScore} pts</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedBucket(null)}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Diagnostic Footer Callout */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80 gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Identifies temporal concentration of queue distress to correlate with upstream microservice traffic spikes.
          </span>
        </div>
        <div className="text-[11px] font-mono text-slate-500">
          Showing {buckets.length} buckets ({bucketInterval} bins) • {events.length} total events logged
        </div>
      </div>
    </div>
  );
};
