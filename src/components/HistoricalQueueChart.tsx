import React, { useState, useMemo, useRef } from 'react';
import {
  Reading,
  AlertEvent,
  AlertState,
  TimeRangeOption,
} from '../types';
import {
  History,
  Clock,
  AlertTriangle,
  AlertOctagon,
  Calendar,
  Filter,
  Layers,
  Sparkles,
  Info,
  Maximize2,
  ChevronRight,
  TrendingUp,
  BarChart3,
  SlidersHorizontal,
  Flame,
  Zap,
  Activity,
  ArrowRight,
} from 'lucide-react';

interface HistoricalQueueChartProps {
  fullHistory: Reading[];
  events: AlertEvent[];
  threshold: number;
  onGenerateSampleHistory: () => void;
}

export const HistoricalQueueChart: React.FC<HistoricalQueueChartProps> = ({
  fullHistory,
  events,
  threshold,
  onGenerateSampleHistory,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRangeOption>('all');
  const [customStartRatio, setCustomStartRatio] = useState<number>(0);
  const [customEndRatio, setCustomEndRatio] = useState<number>(1);
  const [markerFilter, setMarkerFilter] = useState<'all' | 'predicted' | 'active'>('all');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [hoveredData, setHoveredData] = useState<{
    x: number;
    y: number;
    timestamp: number;
    count: number;
    event?: AlertEvent;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Determine earliest and latest timestamps in entire history
  const { minGlobalTime, maxGlobalTime } = useMemo(() => {
    if (fullHistory.length === 0) {
      const now = Date.now() / 1000;
      return { minGlobalTime: now - 300, maxGlobalTime: now };
    }
    const minT = fullHistory[0].timestamp;
    const maxT = fullHistory[fullHistory.length - 1].timestamp;
    return {
      minGlobalTime: minT,
      maxGlobalTime: Math.max(maxT, minT + 60), // ensure non-zero span
    };
  }, [fullHistory]);

  // Determine the active window [windowStart, windowEnd] based on selected timeRange
  const { windowStart, windowEnd } = useMemo(() => {
    const totalSpan = maxGlobalTime - minGlobalTime;

    if (timeRange === 'custom') {
      const s = minGlobalTime + customStartRatio * totalSpan;
      const e = minGlobalTime + customEndRatio * totalSpan;
      return { windowStart: Math.min(s, e - 10), windowEnd: Math.max(e, s + 10) };
    }

    let seconds = totalSpan;
    if (timeRange === '5m') seconds = 5 * 60;
    else if (timeRange === '15m') seconds = 15 * 60;
    else if (timeRange === '30m') seconds = 30 * 60;
    else if (timeRange === '1h') seconds = 60 * 60;
    else if (timeRange === '6h') seconds = 6 * 60 * 60;
    else if (timeRange === 'all') seconds = totalSpan;

    const start = Math.max(minGlobalTime, maxGlobalTime - seconds);
    return { windowStart: start, windowEnd: maxGlobalTime };
  }, [timeRange, minGlobalTime, maxGlobalTime, customStartRatio, customEndRatio]);

  // Filter history readings within current time window
  const visibleHistory = useMemo(() => {
    return fullHistory.filter(
      r => r.timestamp >= windowStart - 1 && r.timestamp <= windowEnd + 1
    );
  }, [fullHistory, windowStart, windowEnd]);

  // Filter events within current time window and filter type
  const visibleEvents = useMemo(() => {
    return events.filter(e => {
      const inWindow = e.timestamp >= windowStart - 2 && e.timestamp <= windowEnd + 2;
      if (!inWindow) return false;
      if (markerFilter === 'predicted') return e.state === 'predicted_breach';
      if (markerFilter === 'active') return e.state === 'active_breach';
      return e.state === 'predicted_breach' || e.state === 'active_breach';
    });
  }, [events, windowStart, windowEnd, markerFilter]);

  // Statistics for visible window
  const stats = useMemo(() => {
    if (visibleHistory.length === 0) {
      return { max: 0, avg: 0, overThresholdPct: 0, predictedCount: 0, activeCount: 0 };
    }
    let max = 0;
    let sum = 0;
    let overCount = 0;
    visibleHistory.forEach(r => {
      if (r.count > max) max = r.count;
      sum += r.count;
      if (r.count > threshold) overCount++;
    });

    const predCount = visibleEvents.filter(e => e.state === 'predicted_breach').length;
    const actCount = visibleEvents.filter(e => e.state === 'active_breach').length;

    return {
      max,
      avg: (sum / visibleHistory.length).toFixed(1),
      overThresholdPct: Math.round((overCount / visibleHistory.length) * 100),
      predictedCount: predCount,
      activeCount: actCount,
    };
  }, [visibleHistory, visibleEvents, threshold]);

  // SVG dimensions
  const width = 840;
  const height = 340;
  const padding = { top: 40, right: 40, bottom: 45, left: 55 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const timeSpan = Math.max(1, windowEnd - windowStart);

  // Maximum Y calculation
  const maxY = useMemo(() => {
    let max = threshold + 4;
    visibleHistory.forEach(r => {
      if (r.count > max) max = r.count + 2;
    });
    return Math.max(max, 10);
  }, [visibleHistory, threshold]);

  const getX = (t: number) => {
    const fraction = (t - windowStart) / timeSpan;
    return padding.left + Math.max(0, Math.min(1, fraction)) * chartWidth;
  };

  const getY = (val: number) => {
    const fraction = val / maxY;
    return height - padding.bottom - fraction * chartHeight;
  };

  const thresholdY = getY(threshold);

  // Build SVG path
  const linePath = useMemo(() => {
    if (visibleHistory.length === 0) return '';
    return visibleHistory.reduce((acc, pt, idx) => {
      const x = getX(pt.timestamp);
      const y = getY(pt.count);
      return idx === 0 ? `M ${x},${y}` : `${acc} L ${x},${y}`;
    }, '');
  }, [visibleHistory, windowStart, timeSpan, maxY]);

  // Area under curve
  const areaPath = useMemo(() => {
    if (visibleHistory.length === 0) return '';
    const firstX = getX(visibleHistory[0].timestamp);
    const lastX = getX(visibleHistory[visibleHistory.length - 1].timestamp);
    const bottomY = getY(0);
    return `${linePath} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
  }, [linePath, visibleHistory, windowStart, timeSpan, maxY]);

  // Time format helper
  const formatTimeLabel = (timestamp: number) => {
    const d = new Date(timestamp * 1000);
    const spanMinutes = timeSpan / 60;
    if (spanMinutes <= 15) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Generate X ticks
  const xTicks = useMemo(() => {
    const ticks: { t: number; label: string; x: number }[] = [];
    const count = 6;
    const step = timeSpan / (count - 1);
    for (let i = 0; i < count; i++) {
      const t = windowStart + i * step;
      ticks.push({
        t,
        label: formatTimeLabel(t),
        x: getX(t),
      });
    }
    return ticks;
  }, [windowStart, timeSpan]);

  // Generate Y ticks
  const yTicks = useMemo(() => {
    const ticks = [];
    const step = maxY > 25 ? 5 : 2;
    for (let c = 0; c <= maxY; c += step) {
      ticks.push({ count: c, y: getY(c) });
    }
    return ticks;
  }, [maxY]);

  // Map each event to its coordinates on the chart
  const eventMarkers = useMemo(() => {
    return visibleEvents.map(e => {
      const x = getX(e.timestamp);
      const y = getY(e.count);
      return {
        event: e,
        x,
        y,
        isPredicted: e.state === 'predicted_breach',
        isActive: e.state === 'active_breach',
      };
    });
  }, [visibleEvents, windowStart, timeSpan, maxY]);

  const selectedEvent = useMemo(() => {
    return events.find(e => e.id === selectedEventId) || null;
  }, [events, selectedEventId]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
      {/* Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                Historical Queue Analysis & Alert Log
                <span className="text-xs font-mono font-normal text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                  {fullHistory.length} total readings
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Visualize historical queue depth trends with pinpoint markers for predicted and active breach triggers.
              </p>
            </div>
          </div>
        </div>

        {/* Time Range Selector Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
            <span className="text-[11px] font-medium text-slate-400 px-2 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Range:
            </span>
            {(['5m', '15m', '30m', '1h', '6h', 'all'] as TimeRangeOption[]).map(option => (
              <button
                key={option}
                onClick={() => setTimeRange(option)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-all ${
                  timeRange === option
                    ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            onClick={onGenerateSampleHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-750 text-indigo-300 border border-indigo-500/30 rounded-lg transition-colors shadow-sm"
            title="Populate 2 hours of synthetic realistic queue data with multiple alert breaches"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Load 2h Scenario</span>
          </button>
        </div>
      </div>

      {/* Stats Summary Bar for the Selected Time Range */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[11px] text-slate-400 font-medium">Readings in Range</div>
          <div className="text-lg font-mono font-bold text-white mt-0.5">
            {visibleHistory.length}
          </div>
        </div>

        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[11px] text-slate-400 font-medium">Peak Queue Depth</div>
          <div className="text-lg font-mono font-bold text-slate-200 mt-0.5 flex items-center gap-1.5">
            <span>{stats.max}</span>
            {stats.max > threshold && (
              <span className="text-[10px] text-rose-400 bg-rose-950/50 px-1.5 py-0.2 rounded border border-rose-900/50 font-normal">
                +{stats.max - threshold} over
              </span>
            )}
          </div>
        </div>

        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[11px] text-slate-400 font-medium">Avg Queue Count</div>
          <div className="text-lg font-mono font-bold text-indigo-300 mt-0.5">
            {stats.avg}
          </div>
        </div>

        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[11px] text-amber-400 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Predicted Breaches</span>
          </div>
          <div className="text-lg font-mono font-bold text-amber-300 mt-0.5">
            {stats.predictedCount}
          </div>
        </div>

        <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
            <AlertOctagon className="w-3 h-3" />
            <span>Active Breaches</span>
          </div>
          <div className="text-lg font-mono font-bold text-rose-400 mt-0.5">
            {stats.activeCount}
          </div>
        </div>
      </div>

      {/* Marker Filter Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Alert Markers:
          </span>
          <button
            onClick={() => setMarkerFilter('all')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              markerFilter === 'all'
                ? 'bg-slate-800 text-white font-medium border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Alert Triggers ({visibleEvents.length})
          </button>
          <button
            onClick={() => setMarkerFilter('predicted')}
            className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
              markerFilter === 'predicted'
                ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40 font-medium'
                : 'text-amber-400/80 hover:text-amber-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            Predicted Only ({stats.predictedCount})
          </button>
          <button
            onClick={() => setMarkerFilter('active')}
            className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
              markerFilter === 'active'
                ? 'bg-rose-950/60 text-rose-300 border border-rose-500/40 font-medium'
                : 'text-rose-400/80 hover:text-rose-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Active Only ({stats.activeCount})
          </button>
        </div>

        <div className="text-slate-500 text-[11px] font-mono">
          Viewing: {new Date(windowStart * 1000).toLocaleTimeString()} →{' '}
          {new Date(windowEnd * 1000).toLocaleTimeString()} (
          {Math.round((windowEnd - windowStart) / 60)} min span)
        </div>
      </div>

      {/* SVG Historical Chart */}
      <div
        ref={containerRef}
        className="w-full overflow-x-auto relative bg-slate-950/80 rounded-xl border border-slate-800 p-2"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          style={{ minWidth: '680px' }}
        >
          <defs>
            {/* Gradient for historical area */}
            <linearGradient id="histAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>

            {/* Gradient for breach zone above threshold */}
            <linearGradient id="histBreachGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.01" />
            </linearGradient>

            {/* Incident drop line gradient for active breach */}
            <linearGradient id="activeBreachLineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#e11d48" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.2" />
            </linearGradient>

            {/* Glowing neon aura filter for active breach markers */}
            <filter id="activeBreachGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Grid lines (horizontal) */}
          {yTicks.map(tick => (
            <g key={`hist-y-${tick.count}`}>
              <line
                x1={padding.left}
                y1={tick.y}
                x2={width - padding.right}
                y2={tick.y}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray={tick.count === 0 ? undefined : '2 4'}
              />
              <text
                x={padding.left - 10}
                y={tick.y + 4}
                fill="#64748b"
                fontSize="10"
                fontFamily="monospace"
                textAnchor="end"
              >
                {tick.count}
              </text>
            </g>
          ))}

          {/* Threshold Danger Zone */}
          <rect
            x={padding.left}
            y={padding.top}
            width={chartWidth}
            height={Math.max(0, thresholdY - padding.top)}
            fill="url(#histBreachGrad)"
          />

          {/* Vertical Time Guides and X Ticks */}
          {xTicks.map(tick => (
            <g key={`hist-x-${tick.t}`}>
              <line
                x1={tick.x}
                y1={padding.top}
                x2={tick.x}
                y2={height - padding.bottom}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={tick.x}
                y={height - padding.bottom + 18}
                fill="#64748b"
                fontSize="10"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Threshold Line */}
          <line
            x1={padding.left}
            y1={thresholdY}
            x2={width - padding.right}
            y2={thresholdY}
            stroke="#f43f5e"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />
          <g transform={`translate(${width - padding.right + 4}, ${thresholdY + 3})`}>
            <text
              x="0"
              y="0"
              fill="#fb7185"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="bold"
            >
              limit {threshold}
            </text>
          </g>

          {/* Historical Area */}
          {areaPath && <path d={areaPath} fill="url(#histAreaGrad)" />}

          {/* Historical Line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#818cf8"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Readings dots (visible if count <= 120 for clarity) */}
          {visibleHistory.length <= 120 &&
            visibleHistory.map((pt, idx) => {
              const cx = getX(pt.timestamp);
              const cy = getY(pt.count);
              const isOver = pt.count > threshold;

              return (
                <circle
                  key={`hist-dot-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={3}
                  fill={isOver ? '#f43f5e' : '#818cf8'}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  className="cursor-pointer hover:r-5 transition-all"
                  onMouseEnter={() => {
                    setHoveredData({
                      x: cx,
                      y: cy,
                      timestamp: pt.timestamp,
                      count: pt.count,
                    });
                  }}
                  onMouseLeave={() => setHoveredData(null)}
                />
              );
            })}

          {/* Alert Trigger Markers */}
          {eventMarkers.map(({ event, x, y, isPredicted, isActive }) => {
            const isSelected = selectedEventId === event.id;

            return (
              <g
                key={`hist-marker-${event.id}`}
                className="cursor-pointer transition-transform"
                onClick={() => setSelectedEventId(event.id === selectedEventId ? null : event.id)}
                onMouseEnter={() => {
                  setHoveredData({
                    x,
                    y,
                    timestamp: event.timestamp,
                    count: event.count,
                    event,
                  });
                }}
                onMouseLeave={() => setHoveredData(null)}
              >
                {/* Vertical pin line dropping down to time axis */}
                <line
                  x1={x}
                  y1={padding.top + 8}
                  x2={x}
                  y2={height - padding.bottom}
                  stroke={isActive ? 'url(#activeBreachLineGrad)' : '#f59e0b'}
                  strokeWidth={isActive ? (isSelected ? '2.5' : '2') : (isSelected ? '2' : '1.5')}
                  strokeDasharray={isActive ? (isSelected ? undefined : '3 2') : '2 2'}
                  strokeOpacity={isSelected ? '1' : '0.85'}
                />

                {/* Animated pulse halo rings for active breach incidents */}
                {isActive && (
                  <>
                    <circle
                      cx={x}
                      cy={padding.top + 14}
                      r={isSelected ? 18 : 13}
                      fill="#f43f5e"
                      fillOpacity="0.25"
                      className="animate-ping"
                    />
                    <circle
                      cx={x}
                      cy={padding.top + 14}
                      r={isSelected ? 14 : 10}
                      fill="#e11d48"
                      fillOpacity="0.3"
                    />
                  </>
                )}

                {/* Marker Flag Pin at top */}
                <g transform={`translate(${x}, ${padding.top + 14})`}>
                  {isActive ? (
                    // Octagonal Badge for Active Breach Incident
                    <g filter="url(#activeBreachGlow)">
                      {/* Outer boundary hexagon/octagon badge */}
                      <rect
                        x="-12"
                        y="-12"
                        width="24"
                        height="24"
                        rx="6"
                        fill="#be123c"
                        stroke="#fecdd3"
                        strokeWidth={isSelected ? '2' : '1.5'}
                        filter="drop-shadow(0 3px 6px rgba(0,0,0,0.6))"
                      />
                      {/* Octagon inner core with contrast border */}
                      <rect
                        x="-8"
                        y="-8"
                        width="16"
                        height="16"
                        rx="3.5"
                        fill="#e11d48"
                      />
                      {/* Distinctive Alert Flame/Lightning Icon inside */}
                      <path
                        d="M -3 3 L 1 -5 L 0 -1 L 3 -1 L -1 5 L 0 1 Z"
                        fill="#ffffff"
                        stroke="#ffffff"
                        strokeWidth="0.5"
                        strokeLinejoin="round"
                      />
                    </g>
                  ) : (
                    // Diamond / Triangle for Predicted Breach
                    <g>
                      <rect
                        x="-9"
                        y="-9"
                        width="18"
                        height="18"
                        rx="4"
                        transform="rotate(45)"
                        fill="#d97706"
                        stroke="#fef3c7"
                        strokeWidth="1.5"
                        filter="drop-shadow(0 2px 4px rgba(0,0,0,0.5))"
                      />
                      {/* Forecast arrow / alert indicator */}
                      <path
                        d="M -3 1 L 0 -3 L 3 1 Z"
                        fill="#ffffff"
                      />
                    </g>
                  )}

                  {/* Marker Label Badge */}
                  <g transform="translate(0, -18)">
                    <rect
                      x={isActive ? -36 : -38}
                      y="-12"
                      width={isActive ? 72 : 76}
                      height="15"
                      rx="3.5"
                      fill={isActive ? (isSelected ? '#9f1239' : '#881337') : '#78350f'}
                      stroke={isActive ? '#fda4af' : '#fde68a'}
                      strokeWidth={isActive && isSelected ? '1.25' : '0.8'}
                    />
                    <text
                      x="0"
                      y="-2"
                      fill={isActive ? '#ffe4e6' : '#fef3c7'}
                      fontSize="8.5"
                      fontFamily="monospace"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {isActive ? '⚡ BREACH' : 'PREDICTED'}
                    </text>
                  </g>
                </g>

                {/* Point on line marker - Target Spike Anchor */}
                {isActive ? (
                  <g>
                    {/* Concentric aura ring around data point spike */}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 10 : 7}
                      fill="#e11d48"
                      fillOpacity="0.35"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 6.5 : 5}
                      fill="#f43f5e"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {/* Center high-contrast bullseye dot */}
                    <circle
                      cx={x}
                      cy={y}
                      r={1.75}
                      fill="#ffffff"
                    />
                  </g>
                ) : (
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 6 : 4.5}
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}

          {/* Hover Tooltip Card */}
          {hoveredData && (
            <g
              transform={`translate(${Math.min(
                width - padding.right - 105,
                Math.max(padding.left + 105, hoveredData.x)
              )}, ${Math.max(padding.top + 34, hoveredData.y - 56)})`}
            >
              {hoveredData.event && hoveredData.event.state === 'active_breach' ? (
                /* Enhanced Active Breach Incident Tooltip */
                <g>
                  <rect
                    x="-100"
                    y="-44"
                    width="200"
                    height="70"
                    rx="7"
                    fill="#030712"
                    stroke="#f43f5e"
                    strokeWidth="1.6"
                    filter="drop-shadow(0 10px 18px rgba(225, 29, 72, 0.4))"
                  />
                  {/* Incident Header Badge */}
                  <rect
                    x="-92"
                    y="-38"
                    width="184"
                    height="16"
                    rx="3"
                    fill="#881337"
                    stroke="#fda4af"
                    strokeWidth="0.6"
                  />
                  <text
                    x="0"
                    y="-27"
                    fill="#ffe4e6"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    🚨 ACTIVE BREACH INCIDENT
                  </text>

                  {/* Queue Depth & Severity Delta */}
                  <text
                    x="0"
                    y="-11"
                    fill="#ffffff"
                    fontSize="10.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    Queue: {hoveredData.count} items ({hoveredData.count > threshold ? `+${hoveredData.count - threshold}` : '0'} over {threshold})
                  </text>

                  {/* Impact Timestamp */}
                  <text
                    x="0"
                    y="3"
                    fill="#cbd5e1"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Timestamp: {new Date(hoveredData.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </text>

                  {/* Action Guidance */}
                  <text
                    x="0"
                    y="17"
                    fill="#fda4af"
                    fontSize="8.5"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Click marker for incident RCA drilldown
                  </text>
                </g>
              ) : hoveredData.event && hoveredData.event.state === 'predicted_breach' ? (
                /* Predicted Breach Tooltip */
                <g>
                  <rect
                    x="-92"
                    y="-36"
                    width="184"
                    height="56"
                    rx="6"
                    fill="#030712"
                    stroke="#f59e0b"
                    strokeWidth="1.4"
                    filter="drop-shadow(0 8px 14px rgba(217, 119, 6, 0.35))"
                  />
                  <text
                    x="0"
                    y="-20"
                    fill="#fef3c7"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    ⚠️ PREDICTED BREACH TRIGGER
                  </text>
                  <text
                    x="0"
                    y="-7"
                    fill="#ffffff"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    Queue: {hoveredData.count} items (limit: {threshold})
                  </text>
                  <text
                    x="0"
                    y="5"
                    fill="#fde68a"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {hoveredData.event.forecast_seconds !== null
                      ? `Crosses threshold in ~${Math.round(hoveredData.event.forecast_seconds)}s`
                      : `Rising trajectory detected`}
                  </text>
                  <text
                    x="0"
                    y="15"
                    fill="#94a3b8"
                    fontSize="8"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {new Date(hoveredData.timestamp * 1000).toLocaleTimeString()}
                  </text>
                </g>
              ) : (
                /* Standard Data Point Tooltip */
                <g>
                  <rect
                    x="-85"
                    y="-30"
                    width="170"
                    height="40"
                    rx="6"
                    fill="#020617"
                    stroke="#475569"
                    strokeWidth="1.2"
                    filter="drop-shadow(0 8px 12px rgba(0,0,0,0.6))"
                  />
                  <text
                    x="0"
                    y="-15"
                    fill="#f8fafc"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    Queue: {hoveredData.count} items {hoveredData.count > threshold ? `(>${threshold})` : ''}
                  </text>
                  <text
                    x="0"
                    y="-2"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Time: {new Date(hoveredData.timestamp * 1000).toLocaleTimeString()}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* X and Y Base lines */}
          <line
            x1={padding.left}
            y1={height - padding.bottom}
            x2={width - padding.right}
            y2={height - padding.bottom}
            stroke="#334155"
            strokeWidth="1.5"
          />
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={height - padding.bottom}
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Axis Titles */}
          <text
            x={padding.left}
            y={padding.top - 14}
            fill="#94a3b8"
            fontSize="10"
            fontFamily="sans-serif"
            fontWeight="500"
          >
            Queue Depth (items)
          </text>
          <text
            x={width - padding.right}
            y={height - 14}
            fill="#94a3b8"
            fontSize="10"
            fontFamily="sans-serif"
            fontWeight="500"
            textAnchor="end"
          >
            Timeline
          </text>
        </svg>
      </div>

      {/* Selected Event Detail Inspector */}
      {selectedEvent && (
        <div className={`p-4 rounded-xl border transition-all ${
          selectedEvent.state === 'active_breach'
            ? 'bg-rose-950/40 border-rose-600/70 text-rose-200 shadow-lg shadow-rose-950/30'
            : 'bg-amber-950/30 border-amber-700/50 text-amber-200'
        }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`p-2.5 rounded-lg ${
                selectedEvent.state === 'active_breach'
                  ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                  : 'bg-amber-500/20 text-amber-400'
              }`}>
                {selectedEvent.state === 'active_breach' ? (
                  <AlertOctagon className="w-5 h-5 text-rose-400 animate-pulse" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-bold uppercase tracking-wider font-mono px-2 py-0.5 rounded ${
                    selectedEvent.state === 'active_breach'
                      ? 'bg-rose-900/60 text-rose-200 border border-rose-700/50'
                      : 'bg-amber-900/60 text-amber-200'
                  }`}>
                    {selectedEvent.state === 'active_breach' ? '🚨 ACTIVE BREACH INCIDENT IMPACT' : `Marker Selected: ${selectedEvent.state.replace('_', ' ')}`}
                  </span>
                  <span className="text-[11px] font-mono text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700">
                    Timestamp: {new Date(selectedEvent.timestamp * 1000).toLocaleString()}
                  </span>
                  {selectedEvent.state === 'active_breach' && (
                    <span className="text-[10px] font-mono font-semibold text-rose-300 bg-rose-950/80 px-2 py-0.5 rounded border border-rose-800/80">
                      Spike Exceeded Threshold by +{Math.max(0, selectedEvent.count - selectedEvent.threshold)} items
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-200 mt-1.5 font-mono">
                  {selectedEvent.message}
                </p>
                <div className="flex items-center gap-4 mt-2 text-xs font-mono text-slate-400 flex-wrap">
                  <span>Reading: <strong className="text-white">{selectedEvent.count}</strong> items</span>
                  <span>Threshold Limit: <strong className="text-white">{selectedEvent.threshold}</strong></span>
                  {selectedEvent.state === 'active_breach' && (
                    <span className="text-rose-300">
                      Impact: <strong className="text-rose-200 font-semibold">{Math.round((selectedEvent.count / selectedEvent.threshold) * 100)}% of limit</strong>
                    </span>
                  )}
                  {selectedEvent.forecast_seconds !== null && (
                    <span>Forecast to cross: <strong className="text-amber-300">~{Math.round(selectedEvent.forecast_seconds)}s</strong></span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedEventId(null)}
              className="text-xs font-mono text-slate-400 hover:text-white px-2.5 py-1 bg-slate-800/90 rounded border border-slate-700 hover:bg-slate-750 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Legend & Guidance */}
      <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-400 gap-2">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-indigo-400 inline-block" />
            <span>Queue Count Curve</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-rose-500 border-b border-rose-400 inline-block" />
            <span>Threshold ({threshold})</span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-400">
            <span className="w-2.5 h-2.5 bg-amber-500 rotate-45 inline-block" />
            <span>Predicted Breach Marker</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-400 font-medium">
            <span className="w-3 h-3 bg-rose-600 rounded-sm border border-rose-300 inline-flex items-center justify-center text-[8px] text-white">⚡</span>
            <span>Active Breach Incident Pin</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-500">
          Hover or click active breach markers along the curve for instant system incident RCA correlation.
        </div>
      </div>
    </div>
  );
};
