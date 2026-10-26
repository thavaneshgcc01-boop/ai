import { AlertEvent, AlertState, Reading } from '../types';

export interface BreachEventEpisode {
  id: string;
  episodeNumber: number;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  isOngoing: boolean;
  peakCount: number;
  averageCount: number;
  detectionType: 'active_breach' | 'threshold_exceedance';
  recoveryTimeSeconds?: number;
}

export type BreachCalculationMode = 'sla_incidents' | 'all_exceedances';

export interface BreachPerformanceMetrics {
  mode: BreachCalculationMode;
  totalBreachTimeSeconds: number;
  averageBreachDurationSeconds: number;
  breachEventCount: number;
  completedBreachCount: number;
  ongoingBreachCount: number;
  longestBreachSeconds: number;
  shortestBreachSeconds: number;
  totalObservedSpanSeconds: number;
  breachRatioPercentage: number;
  meanTimeBetweenBreachesSeconds: number | null;
  breachDurationTrend: 'shortening' | 'lengthening' | 'stable' | 'insufficient_data';
  episodes: BreachEventEpisode[];
}

/**
 * Format duration in seconds into human-readable representation
 * e.g., 45 -> "45s", 125 -> "2m 05s", 3720 -> "1h 02m 00s"
 */
export function formatDurationCompact(seconds: number): string {
  const sec = Math.max(0, Math.round(seconds));
  if (sec < 60) {
    return `${sec}s`;
  }
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, '0')}m ${remSec.toString().padStart(2, '0')}s`;
  }
  return `${minutes}m ${remSec.toString().padStart(2, '0')}s`;
}

/**
 * Format timestamp into short time string (HH:MM:SS)
 */
export function formatEpisodeTime(timestamp: number): string {
  if (!timestamp || isNaN(timestamp)) return '--:--:--';
  const d = new Date(timestamp * 1000);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

/**
 * Pure function to calculate comprehensive breach performance metrics
 */
export function calculateBreachPerformanceMetrics(
  events: AlertEvent[],
  fullHistory: Reading[],
  threshold: number,
  sustainSeconds: number,
  currentState: AlertState,
  breachStart: number | null,
  mode: BreachCalculationMode = 'sla_incidents',
  overrideNow?: number
): BreachPerformanceMetrics {
  const sortedHistory = [...fullHistory].sort((a, b) => a.timestamp - b.timestamp);
  const defaultInterval = sortedHistory.length > 1
    ? Math.max(1, Math.round((sortedHistory[sortedHistory.length - 1].timestamp - sortedHistory[0].timestamp) / (sortedHistory.length - 1)))
    : 30;

  const now = overrideNow !== undefined
    ? overrideNow
    : (sortedHistory.length > 0
        ? sortedHistory[sortedHistory.length - 1].timestamp
        : Date.now() / 1000);

  // Time window bounds
  let minTime = now;
  let maxTime = now;
  if (sortedHistory.length > 0) {
    minTime = sortedHistory[0].timestamp;
    maxTime = Math.max(sortedHistory[sortedHistory.length - 1].timestamp, now);
  } else if (events.length > 0) {
    minTime = Math.min(...events.map(e => e.timestamp));
    maxTime = Math.max(...events.map(e => e.timestamp), now);
  }
  const totalObservedSpanSeconds = Math.max(1, maxTime - minTime);

  let episodes: BreachEventEpisode[] = [];

  if (mode === 'all_exceedances') {
    // Mode: Contiguous raw queue threshold excursions (count > threshold)
    let inExcursion = false;
    let excursionStart = 0;
    let currentSamples: Reading[] = [];
    let episodeIdx = 1;

    for (let i = 0; i < sortedHistory.length; i++) {
      const r = sortedHistory[i];
      if (r.count > threshold) {
        if (!inExcursion) {
          inExcursion = true;
          excursionStart = r.timestamp;
          currentSamples = [r];
        } else {
          currentSamples.push(r);
        }
      } else {
        if (inExcursion) {
          // Closed excursion
          const lastSample = currentSamples[currentSamples.length - 1];
          const excursionEnd = lastSample.timestamp + defaultInterval;
          const duration = Math.max(1, excursionEnd - excursionStart);
          const maxC = Math.max(...currentSamples.map(s => s.count));
          const avgC = currentSamples.reduce((acc, s) => acc + s.count, 0) / currentSamples.length;

          episodes.push({
            id: `exc-${excursionStart}-${episodeIdx}`,
            episodeNumber: episodeIdx++,
            startTime: excursionStart,
            endTime: excursionEnd,
            durationSeconds: duration,
            isOngoing: false,
            peakCount: maxC,
            averageCount: Math.round(avgC * 10) / 10,
            detectionType: 'threshold_exceedance',
          });
          inExcursion = false;
          currentSamples = [];
        }
      }
    }

    // Check if excursion is currently open at end of history
    if (inExcursion && currentSamples.length > 0) {
      const lastSample = currentSamples[currentSamples.length - 1];
      const excursionEnd = Math.max(lastSample.timestamp + defaultInterval, now);
      const duration = Math.max(1, excursionEnd - excursionStart);
      const maxC = Math.max(...currentSamples.map(s => s.count));
      const avgC = currentSamples.reduce((acc, s) => acc + s.count, 0) / currentSamples.length;

      episodes.push({
        id: `exc-${excursionStart}-${episodeIdx}`,
        episodeNumber: episodeIdx++,
        startTime: excursionStart,
        endTime: excursionEnd,
        durationSeconds: duration,
        isOngoing: currentState === 'active_breach' || (sortedHistory.length > 0 && sortedHistory[sortedHistory.length - 1].count > threshold),
        peakCount: maxC,
        averageCount: Math.round(avgC * 10) / 10,
        detectionType: 'threshold_exceedance',
      });
    }
  } else {
    // Mode: SLA Incidents (active_breach alerts and sustained threshold crossings)
    // Sort events chronologically (oldest first)
    const sortedEvents = [...events].sort((a, b) => a.timestamp - b.timestamp);

    let activeEpisode: Partial<BreachEventEpisode> | null = null;
    let episodeIdx = 1;

    for (let i = 0; i < sortedEvents.length; i++) {
      const ev = sortedEvents[i];

      if (ev.state === 'active_breach') {
        if (!activeEpisode) {
          // Identify start of breach: look back in history to find when count first exceeded threshold
          let estimatedStart = ev.timestamp - sustainSeconds;
          // Cross-reference with sortedHistory
          const preReadings = sortedHistory.filter(r => r.timestamp <= ev.timestamp);
          let firstOverIndex = -1;
          for (let j = preReadings.length - 1; j >= 0; j--) {
            if (preReadings[j].count > threshold) {
              firstOverIndex = j;
            } else {
              break;
            }
          }
          if (firstOverIndex !== -1) {
            estimatedStart = preReadings[firstOverIndex].timestamp;
          }

          activeEpisode = {
            id: `breach-ep-${estimatedStart}-${episodeIdx}`,
            episodeNumber: episodeIdx++,
            startTime: estimatedStart,
            endTime: ev.timestamp,
            isOngoing: true,
            peakCount: ev.count,
            averageCount: ev.count,
            detectionType: 'active_breach',
          };
        } else {
          // Update peak during sustained incident
          if (activeEpisode.peakCount !== undefined && ev.count > activeEpisode.peakCount) {
            activeEpisode.peakCount = ev.count;
          }
        }
      } else if (ev.state === 'normal' && activeEpisode) {
        // Closed incident
        const endT = ev.timestamp;
        const dur = Math.max(1, endT - (activeEpisode.startTime ?? endT));

        // Compute average count in this episode window from history
        const episodeReadings = sortedHistory.filter(
          r => r.timestamp >= (activeEpisode?.startTime ?? 0) && r.timestamp <= endT
        );
        const peakInHistory = episodeReadings.length > 0
          ? Math.max(...episodeReadings.map(r => r.count), activeEpisode.peakCount ?? 0)
          : (activeEpisode.peakCount ?? threshold);
        const avgInHistory = episodeReadings.length > 0
          ? episodeReadings.reduce((sum, r) => sum + r.count, 0) / episodeReadings.length
          : (activeEpisode.averageCount ?? threshold);

        episodes.push({
          id: activeEpisode.id ?? `breach-ep-${endT}-${episodeIdx}`,
          episodeNumber: activeEpisode.episodeNumber ?? episodeIdx++,
          startTime: activeEpisode.startTime ?? (endT - dur),
          endTime: endT,
          durationSeconds: dur,
          isOngoing: false,
          peakCount: peakInHistory,
          averageCount: Math.round(avgInHistory * 10) / 10,
          detectionType: 'active_breach',
        });
        activeEpisode = null;
      }
    }

    // Handle ongoing episode if currently active or unclosed
    if (activeEpisode) {
      const endT = now;
      const dur = Math.max(1, endT - (activeEpisode.startTime ?? endT));
      const isActuallyActive = currentState === 'active_breach';

      const episodeReadings = sortedHistory.filter(
        r => r.timestamp >= (activeEpisode?.startTime ?? 0)
      );
      const peakInHistory = episodeReadings.length > 0
        ? Math.max(...episodeReadings.map(r => r.count), activeEpisode.peakCount ?? 0)
        : (activeEpisode.peakCount ?? threshold);
      const avgInHistory = episodeReadings.length > 0
        ? episodeReadings.reduce((sum, r) => sum + r.count, 0) / episodeReadings.length
        : (activeEpisode.averageCount ?? threshold);

      episodes.push({
        id: activeEpisode.id ?? `breach-ep-${now}-${episodeIdx}`,
        episodeNumber: activeEpisode.episodeNumber ?? episodeIdx++,
        startTime: activeEpisode.startTime ?? (endT - dur),
        endTime: endT,
        durationSeconds: dur,
        isOngoing: isActuallyActive,
        peakCount: peakInHistory,
        averageCount: Math.round(avgInHistory * 10) / 10,
        detectionType: 'active_breach',
      });
    } else if (currentState === 'active_breach' && breachStart !== null) {
      // Monitor is currently in active breach but no event logged yet
      const startT = breachStart;
      const dur = Math.max(1, now - startT);
      const lastCount = sortedHistory.length > 0 ? sortedHistory[sortedHistory.length - 1].count : threshold;

      episodes.push({
        id: `breach-ep-live-${startT}`,
        episodeNumber: episodeIdx++,
        startTime: startT,
        endTime: now,
        durationSeconds: dur,
        isOngoing: true,
        peakCount: lastCount,
        averageCount: lastCount,
        detectionType: 'active_breach',
      });
    }
  }

  // Fallback: If mode is 'sla_incidents' and events is empty but history has sustained periods
  if (episodes.length === 0 && sortedHistory.length > 0) {
    let sustainedRun: Reading[] = [];
    let runStart = 0;
    let fallbackIdx = 1;

    for (let i = 0; i < sortedHistory.length; i++) {
      const r = sortedHistory[i];
      if (r.count > threshold) {
        if (sustainedRun.length === 0) {
          runStart = r.timestamp;
        }
        sustainedRun.push(r);
      } else {
        if (sustainedRun.length > 0) {
          const runEnd = sustainedRun[sustainedRun.length - 1].timestamp + defaultInterval;
          const runDur = runEnd - runStart;
          if (runDur >= sustainSeconds) {
            const maxC = Math.max(...sustainedRun.map(s => s.count));
            const avgC = sustainedRun.reduce((sum, s) => sum + s.count, 0) / sustainedRun.length;
            episodes.push({
              id: `fallback-ep-${runStart}-${fallbackIdx}`,
              episodeNumber: fallbackIdx++,
              startTime: runStart,
              endTime: runEnd,
              durationSeconds: runDur,
              isOngoing: false,
              peakCount: maxC,
              averageCount: Math.round(avgC * 10) / 10,
              detectionType: 'active_breach',
            });
          }
          sustainedRun = [];
        }
      }
    }

    if (sustainedRun.length > 0) {
      const runEnd = Math.max(sustainedRun[sustainedRun.length - 1].timestamp + defaultInterval, now);
      const runDur = runEnd - runStart;
      if (runDur >= sustainSeconds) {
        const maxC = Math.max(...sustainedRun.map(s => s.count));
        const avgC = sustainedRun.reduce((sum, s) => sum + s.count, 0) / sustainedRun.length;
        episodes.push({
          id: `fallback-ep-${runStart}-${fallbackIdx}`,
          episodeNumber: fallbackIdx++,
          startTime: runStart,
          endTime: runEnd,
          durationSeconds: runDur,
          isOngoing: currentState === 'active_breach',
          peakCount: maxC,
          averageCount: Math.round(avgC * 10) / 10,
          detectionType: 'active_breach',
        });
      }
    }
  }

  // Calculate aggregated metrics
  const breachEventCount = episodes.length;
  const completedBreachCount = episodes.filter(e => !e.isOngoing).length;
  const ongoingBreachCount = episodes.filter(e => e.isOngoing).length;

  const totalBreachTimeSeconds = episodes.reduce((acc, e) => acc + e.durationSeconds, 0);

  const averageBreachDurationSeconds = breachEventCount > 0
    ? Math.round((totalBreachTimeSeconds / breachEventCount) * 10) / 10
    : 0;

  const longestBreachSeconds = breachEventCount > 0
    ? Math.max(...episodes.map(e => e.durationSeconds))
    : 0;

  const shortestBreachSeconds = breachEventCount > 0
    ? Math.min(...episodes.map(e => e.durationSeconds))
    : 0;

  const breachRatioPercentage = totalObservedSpanSeconds > 0
    ? Math.min(100, Math.round((totalBreachTimeSeconds / totalObservedSpanSeconds) * 1000) / 10)
    : 0;

  // Mean Time Between Breaches (MTBF)
  let meanTimeBetweenBreachesSeconds: number | null = null;
  if (episodes.length >= 2) {
    let totalInterArrival = 0;
    for (let i = 1; i < episodes.length; i++) {
      const prevEnd = episodes[i - 1].endTime;
      const currStart = episodes[i].startTime;
      totalInterArrival += Math.max(0, currStart - prevEnd);
    }
    meanTimeBetweenBreachesSeconds = Math.round(totalInterArrival / (episodes.length - 1));
  }

  // Trend determination
  let breachDurationTrend: 'shortening' | 'lengthening' | 'stable' | 'insufficient_data' = 'insufficient_data';
  if (episodes.length >= 3) {
    const half = Math.floor(episodes.length / 2);
    const firstHalfAvg = episodes.slice(0, half).reduce((sum, e) => sum + e.durationSeconds, 0) / half;
    const secondHalfAvg = episodes.slice(-half).reduce((sum, e) => sum + e.durationSeconds, 0) / half;

    const diffPct = (secondHalfAvg - firstHalfAvg) / Math.max(1, firstHalfAvg);
    if (diffPct < -0.10) {
      breachDurationTrend = 'shortening'; // durations shortening (improving!)
    } else if (diffPct > 0.10) {
      breachDurationTrend = 'lengthening'; // durations lengthening (degrading!)
    } else {
      breachDurationTrend = 'stable';
    }
  }

  return {
    mode,
    totalBreachTimeSeconds,
    averageBreachDurationSeconds,
    breachEventCount,
    completedBreachCount,
    ongoingBreachCount,
    longestBreachSeconds,
    shortestBreachSeconds,
    totalObservedSpanSeconds,
    breachRatioPercentage,
    meanTimeBetweenBreachesSeconds,
    breachDurationTrend,
    episodes,
  };
}
