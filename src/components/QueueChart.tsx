import React, { useState, useRef, useMemo } from 'react';
import { Reading, AlertState, RegressionDetails } from '../types';
import { Target, TrendingUp, Info } from 'lucide-react';

interface QueueChartProps {
  history: Reading[];
  threshold: number;
  sustainSeconds: number;
  windowSeconds: number;
  lookaheadSeconds: number;
  state: AlertState;
  breachStart: number | null;
  regression: RegressionDetails;
}

export const QueueChart: React.FC<QueueChartProps> = ({
  history,
  threshold,
  sustainSeconds,
  windowSeconds,
  lookaheadSeconds,
  state,
  breachStart,
  regression,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredPoint, setHoveredPoint] = useState<{
    x: number;
    y: number;
    timeLabel: string;
    count: number;
    type: 'history' | 'projection' | 'threshold' | 'crossing';
  } | null>(null);

  // Determine current reference timestamp
  const now = useMemo(() => {
    if (history.length > 0) {
      return history[history.length - 1].timestamp;
    }
    return Date.now() / 1000;
  }, [history]);

  // Chart dimensions & margins
  const width = 800;
  const height = 360;
  const padding = { top: 30, right: 60, bottom: 45, left: 55 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Time domains: from (now - windowSeconds) to (now + lookaheadSeconds)
  const minTime = now - windowSeconds;
  const maxTime = now + lookaheadSeconds;
  const timeSpan = maxTime - minTime;

  // Y domain: max count among history, threshold, projection
  const maxY = useMemo(() => {
    let max = threshold + 4;
    history.forEach(p => {
      if (p.count > max) max = p.count + 2;
    });
    if (regression.hasEnoughSamples && regression.slope > 0) {
      const projAtLookahead = regression.intercept + regression.slope * lookaheadSeconds;
      if (projAtLookahead > max) max = Math.min(projAtLookahead + 2, threshold * 3);
    }
    return Math.max(max, 12);
  }, [history, threshold, regression, lookaheadSeconds]);

  // Coordinate transforms
  const getX = (t: number) => {
    const fraction = (t - minTime) / timeSpan;
    return padding.left + fraction * chartWidth;
  };

  const getY = (val: number) => {
    const fraction = val / maxY;
    return height - padding.bottom - fraction * chartHeight;
  };

  const nowX = getX(now);
  const thresholdY = getY(threshold);

  // Historical line points
  const historyPath = useMemo(() => {
    if (history.length === 0) return '';
    return history.reduce((acc, pt, idx) => {
      const x = getX(pt.timestamp);
      const y = getY(pt.count);
      return idx === 0 ? `M ${x},${y}` : `${acc} L ${x},${y}`;
    }, '');
  }, [history, minTime, timeSpan, maxY]);

  // Area under history
  const historyAreaPath = useMemo(() => {
    if (history.length === 0) return '';
    const firstX = getX(history[0].timestamp);
    const lastX = getX(history[history.length - 1].timestamp);
    const bottomY = getY(0);
    return `${historyPath} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
  }, [historyPath, history, minTime, timeSpan, maxY]);

  // Fitted regression line over historical window
  const fittedRegressionPath = useMemo(() => {
    if (!regression.hasEnoughSamples || history.length === 0) return '';
    const firstT = history[0].timestamp;
    const relT0 = firstT - now;
    const y0 = regression.intercept + regression.slope * relT0;
    const yNow = regression.intercept; // at relT = 0
    return `M ${getX(firstT)},${getY(y0)} L ${nowX},${getY(yNow)}`;
  }, [regression, history, now, nowX, minTime, timeSpan, maxY]);

  // Forecast projection line (into future)
  const projectionPath = useMemo(() => {
    if (!regression.hasEnoughSamples || regression.slope <= 0) return '';
    const startX = nowX;
    const startY = getY(regression.intercept);
    const endT = now + lookaheadSeconds;
    const endCount = regression.intercept + regression.slope * lookaheadSeconds;
    const endX = getX(endT);
    const endY = getY(endCount);
    return `M ${startX},${startY} L ${endX},${endY}`;
  }, [regression, now, nowX, lookaheadSeconds, minTime, timeSpan, maxY]);

  // Crossing point coordinates if crossing is projected within lookahead
  const crossingPoint = useMemo(() => {
    if (
      regression.hasEnoughSamples &&
      regression.secondsToCross !== null &&
      regression.secondsToCross <= lookaheadSeconds &&
      regression.secondsToCross >= 0
    ) {
      const crossingTime = now + regression.secondsToCross;
      return {
        x: getX(crossingTime),
        y: thresholdY,
        seconds: regression.secondsToCross,
        crossingTime,
      };
    }
    return null;
  }, [regression, now, lookaheadSeconds, thresholdY, minTime, timeSpan]);

  // Generate X-axis ticks (relative time, e.g. -300s, -180s, -60s, NOW, +60s, +180s)
  const xTicks = useMemo(() => {
    const ticks: { t: number; label: string; x: number; isNow: boolean }[] = [];
    const step = 60; // 1 minute ticks

    // Past ticks
    for (let offset = -windowSeconds; offset < 0; offset += step) {
      const t = now + offset;
      if (t >= minTime) {
        ticks.push({
          t,
          label: `${Math.round(offset)}s`,
          x: getX(t),
          isNow: false,
        });
      }
    }

    // Now tick
    ticks.push({
      t: now,
      label: 'NOW',
      x: nowX,
      isNow: true,
    });

    // Future ticks
    for (let offset = step; offset <= lookaheadSeconds; offset += step) {
      const t = now + offset;
      if (t <= maxTime) {
        ticks.push({
          t,
          label: `+${Math.round(offset)}s`,
          x: getX(t),
          isNow: false,
        });
      }
    }

    return ticks;
  }, [now, windowSeconds, lookaheadSeconds, minTime, maxTime, nowX]);

  // Y-axis ticks
  const yTicks = useMemo(() => {
    const ticks = [];
    const step = maxY > 20 ? 5 : 2;
    for (let count = 0; count <= maxY; count += step) {
      ticks.push({ count, y: getY(count) });
    }
    return ticks;
  }, [maxY]);

  // Active breach interval start X
  const breachStartX = breachStart !== null && breachStart >= minTime ? getX(breachStart) : null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 relative shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
          <h3 className="text-sm font-semibold text-slate-200">
            Queue Trajectory & Lookahead Horizon
          </h3>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono flex-wrap">
          <div className="flex items-center gap-1.5 text-slate-400">
            <span className="w-3 h-0.5 bg-indigo-400 inline-block" />
            <span>Actual History ({history.length})</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-400">
            <span className="w-3 h-0.5 bg-rose-500 border-b border-rose-400 inline-block" />
            <span>Threshold ({threshold})</span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-300">
            <span className="w-3 h-0.5 border-b-2 border-dashed border-amber-400 inline-block" />
            <span>Least-Squares Forecast</span>
          </div>
        </div>
      </div>

      <div ref={containerRef} className="w-full overflow-x-auto relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          style={{ minWidth: '640px' }}
        >
          <defs>
            {/* Linear gradient for history area */}
            <linearGradient id="historyAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>

            {/* Lookahead future zone gradient */}
            <linearGradient id="lookaheadGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
            </linearGradient>

            {/* Breach danger zone gradient */}
            <linearGradient id="dangerZoneGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Background Grid Lines (Horizontal) */}
          {yTicks.map(tick => (
            <g key={`y-grid-${tick.count}`}>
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

          {/* Danger zone above threshold */}
          <rect
            x={padding.left}
            y={padding.top}
            width={chartWidth}
            height={Math.max(0, thresholdY - padding.top)}
            fill="url(#dangerZoneGrad)"
          />

          {/* Future Lookahead Horizon shaded region */}
          <rect
            x={nowX}
            y={padding.top}
            width={Math.max(0, width - padding.right - nowX)}
            height={chartHeight}
            fill="url(#lookaheadGrad)"
          />

          {/* Active breach highlight if sustained above threshold */}
          {breachStartX !== null && (
            <rect
              x={breachStartX}
              y={padding.top}
              width={Math.max(0, nowX - breachStartX)}
              height={chartHeight}
              fill="#f43f5e"
              fillOpacity="0.12"
            />
          )}

          {/* Time ticks and vertical guides */}
          {xTicks.map(tick => (
            <g key={`x-tick-${tick.t}`}>
              <line
                x1={tick.x}
                y1={padding.top}
                x2={tick.x}
                y2={height - padding.bottom}
                stroke={tick.isNow ? '#475569' : '#1e293b'}
                strokeWidth={tick.isNow ? '1.5' : '1'}
                strokeDasharray={tick.isNow ? undefined : '3 3'}
              />
              <text
                x={tick.x}
                y={height - padding.bottom + 18}
                fill={tick.isNow ? '#94a3b8' : '#64748b'}
                fontSize="10"
                fontWeight={tick.isNow ? 'bold' : 'normal'}
                fontFamily="monospace"
                textAnchor="middle"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Critical Threshold Line */}
          <line
            x1={padding.left}
            y1={thresholdY}
            x2={width - padding.right}
            y2={thresholdY}
            stroke="#f43f5e"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <g transform={`translate(${width - padding.right + 6}, ${thresholdY + 3})`}>
            <rect
              x="0"
              y="-10"
              width="48"
              height="18"
              rx="4"
              fill="#881337"
              stroke="#f43f5e"
              strokeWidth="1"
            />
            <text
              x="24"
              y="3"
              fill="#fda4af"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
              textAnchor="middle"
            >
              limit {threshold}
            </text>
          </g>

          {/* History Area Fill */}
          {historyAreaPath && (
            <path d={historyAreaPath} fill="url(#historyAreaGrad)" />
          )}

          {/* Historical Reading Line */}
          {historyPath && (
            <path
              d={historyPath}
              fill="none"
              stroke="#818cf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Fitted Regression Line through past samples */}
          {fittedRegressionPath && (
            <path
              d={fittedRegressionPath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeOpacity="0.75"
            />
          )}

          {/* Projected Trend Line into the future */}
          {projectionPath && (
            <path
              d={projectionPath}
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}

          {/* "NOW" vertical dividing line */}
          <line
            x1={nowX}
            y1={padding.top}
            x2={nowX}
            y2={height - padding.bottom}
            stroke="#e2e8f0"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
          <text
            x={nowX}
            y={padding.top - 10}
            fill="#cbd5e1"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="middle"
          >
            CURRENT INGEST (x=0)
          </text>

          {/* Lookahead window label in future zone */}
          <text
            x={nowX + (width - padding.right - nowX) / 2}
            y={padding.top + 18}
            fill="#d97706"
            fontSize="11"
            fontFamily="monospace"
            textAnchor="middle"
            fillOpacity="0.7"
          >
            ← PROACTIVE FORECAST ZONE ({lookaheadSeconds}s) →
          </text>

          {/* Projected Crossing Point Marker */}
          {crossingPoint && (
            <g
              transform={`translate(${crossingPoint.x}, ${crossingPoint.y})`}
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoveredPoint({
                  x: crossingPoint.x,
                  y: crossingPoint.y,
                  timeLabel: `in ~${Math.round(crossingPoint.seconds)}s`,
                  count: threshold,
                  type: 'crossing',
                })
              }
              onMouseLeave={() => setHoveredPoint(null)}
            >
              {/* Outer pulsing ping */}
              <circle r="12" fill="#f59e0b" fillOpacity="0.25" className="animate-ping" />
              <circle r="7" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
              <circle r="2.5" fill="#ffffff" />

              {/* Crossing callout bubble */}
              <g transform="translate(0, -22)">
                <rect
                  x="-42"
                  y="-14"
                  width="84"
                  height="20"
                  rx="4"
                  fill="#78350f"
                  stroke="#fbbf24"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="0"
                  fill="#fef3c7"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  ETA: ~{Math.round(crossingPoint.seconds)}s
                </text>
              </g>
            </g>
          )}

          {/* Historical Data Dots */}
          {history.map((pt, idx) => {
            const cx = getX(pt.timestamp);
            const cy = getY(pt.count);
            const isLatest = idx === history.length - 1;
            const isOver = pt.count > threshold;

            return (
              <g
                key={`dot-${idx}-${pt.timestamp}`}
                className="cursor-pointer transition-transform hover:scale-125"
                onMouseEnter={() => {
                  const relSec = Math.round(pt.timestamp - now);
                  const relStr = relSec === 0 ? 'Now' : `${relSec}s`;
                  setHoveredPoint({
                    x: cx,
                    y: cy,
                    timeLabel: relStr,
                    count: pt.count,
                    type: 'history',
                  });
                }}
                onMouseLeave={() => setHoveredPoint(null)}
              >
                {isLatest && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="8"
                    fill={isOver ? '#f43f5e' : '#6366f1'}
                    fillOpacity="0.3"
                    className="animate-ping"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isLatest ? 5.5 : 4}
                  fill={isOver ? '#f43f5e' : '#818cf8'}
                  stroke="#0f172a"
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Hover Tooltip Overlay */}
          {hoveredPoint && (
            <g transform={`translate(${hoveredPoint.x}, ${Math.max(padding.top + 20, hoveredPoint.y - 35)})`}>
              <rect
                x="-55"
                y="-24"
                width="110"
                height="28"
                rx="6"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="1"
                filter="drop-shadow(0 4px 6px rgba(0,0,0,0.5))"
              />
              <text
                x="0"
                y="-11"
                fill="#f1f5f9"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
              >
                Queue: {hoveredPoint.count} items
              </text>
              <text
                x="0"
                y="-1"
                fill="#94a3b8"
                fontSize="9"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Time: {hoveredPoint.timeLabel}
              </text>
            </g>
          )}

          {/* X Axis Base Line */}
          <line
            x1={padding.left}
            y1={height - padding.bottom}
            x2={width - padding.right}
            y2={height - padding.bottom}
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Y Axis Base Line */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={height - padding.bottom}
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Axis Labels */}
          <text
            x={padding.left}
            y={padding.top - 12}
            fill="#94a3b8"
            fontSize="11"
            fontFamily="sans-serif"
            fontWeight="500"
          >
            Queue Depth (items)
          </text>
          <text
            x={width - padding.right}
            y={height - 12}
            fill="#94a3b8"
            fontSize="11"
            fontFamily="sans-serif"
            fontWeight="500"
            textAnchor="end"
          >
            Timeline (relative seconds)
          </text>
        </svg>
      </div>

      {/* Legend & Insight Footer */}
      <div className="mt-3 pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-400 gap-2">
        <div className="flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            {regression.hasEnoughSamples ? (
              regression.slope > 0 ? (
                <>
                  Queue is increasing at{' '}
                  <strong className="text-amber-400 font-mono">
                    +{(regression.slope * 60).toFixed(1)} items/min
                  </strong>
                  . Projected at current time (x=0):{' '}
                  <strong className="text-slate-200 font-mono">
                    {regression.currentProjected.toFixed(1)}
                  </strong>
                  .
                </>
              ) : (
                <>
                  Queue trend is non-increasing ({regression.slope <= 0 ? 'shrinking/flat' : 'stable'}), no proactive breach projected.
                </>
              )
            ) : (
              <>
                Need at least {history.length}/4 samples in window ({windowSeconds}s) to begin linear regression forecasting.
              </>
            )}
          </span>
        </div>

        {breachStart !== null && (
          <div className="font-mono text-rose-400 bg-rose-950/40 px-2 py-0.5 rounded border border-rose-900/50 self-start sm:self-auto">
            Sustained over threshold for {Math.round(now - breachStart)}s (sustain target: {sustainSeconds}s)
          </div>
        )}
      </div>
    </div>
  );
};
