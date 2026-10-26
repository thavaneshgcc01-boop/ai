import { AlertState, SeverityTier } from '../types';

export interface SeverityTierConfig {
  tier: SeverityTier;
  label: string;
  badgeLabel: string;
  rangeDescription: string;
  minRatio: number;
  maxRatio: number; // exclusive except for critical
  color: {
    name: 'emerald' | 'amber' | 'orange' | 'rose';
    text: string;
    bg: string;
    border: string;
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    barFill: string;
    glow: string;
    ring: string;
    gradient: string;
  };
  urgencyText: string;
  actionGuidance: string;
}

export const SEVERITY_TIERS: Record<SeverityTier, SeverityTierConfig> = {
  low: {
    tier: 'low',
    label: 'Low',
    badgeLabel: 'Low Urgency',
    rangeDescription: '< 50% Threshold',
    minRatio: 0,
    maxRatio: 0.5,
    color: {
      name: 'emerald',
      text: 'text-emerald-400',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/30',
      badgeBg: 'bg-emerald-500/15',
      badgeBorder: 'border-emerald-500/30',
      badgeText: 'text-emerald-300',
      barFill: 'bg-emerald-500',
      glow: 'shadow-emerald-950/20',
      ring: 'ring-emerald-500/40',
      gradient: 'from-emerald-950/40 via-slate-900/60 to-slate-900/80',
    },
    urgencyText: 'Nominal Load — Headroom Optimal',
    actionGuidance: 'System operations within comfortable safety margin. No operator action required.',
  },
  medium: {
    tier: 'medium',
    label: 'Medium',
    badgeLabel: 'Medium Urgency',
    rangeDescription: '50% – 79% Threshold',
    minRatio: 0.5,
    maxRatio: 0.8,
    color: {
      name: 'amber',
      text: 'text-amber-400',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/40',
      badgeBg: 'bg-amber-500/20',
      badgeBorder: 'border-amber-500/35',
      badgeText: 'text-amber-300',
      barFill: 'bg-amber-500',
      glow: 'shadow-amber-950/25',
      ring: 'ring-amber-500/40',
      gradient: 'from-amber-950/40 via-slate-900/60 to-slate-900/80',
    },
    urgencyText: 'Elevated Load — Monitor Inflow',
    actionGuidance: 'Queue depth elevated past 50% headroom. Monitor worker processing rate and arrival velocity.',
  },
  high: {
    tier: 'high',
    label: 'High',
    badgeLabel: 'High Urgency',
    rangeDescription: '80% – 99% Threshold',
    minRatio: 0.8,
    maxRatio: 1.0,
    color: {
      name: 'orange',
      text: 'text-orange-400',
      bg: 'bg-orange-500/15',
      border: 'border-orange-500/40',
      badgeBg: 'bg-orange-500/20',
      badgeBorder: 'border-orange-500/40',
      badgeText: 'text-orange-300',
      barFill: 'bg-orange-500',
      glow: 'shadow-orange-950/30',
      ring: 'ring-orange-500/50',
      gradient: 'from-orange-950/45 via-slate-900/60 to-slate-900/80',
    },
    urgencyText: 'High Urgency — Imminent Threshold Risk',
    actionGuidance: 'Queue approaching capacity limit. Prepare auto-scaling or traffic shaping to avert sustained breach.',
  },
  critical: {
    tier: 'critical',
    label: 'Critical',
    badgeLabel: 'Critical Urgency',
    rangeDescription: '≥ 100% Threshold',
    minRatio: 1.0,
    maxRatio: Infinity,
    color: {
      name: 'rose',
      text: 'text-rose-400',
      bg: 'bg-rose-500/20',
      border: 'border-rose-500/50',
      badgeBg: 'bg-rose-500/25',
      badgeBorder: 'border-rose-500/40',
      badgeText: 'text-rose-200',
      barFill: 'bg-rose-500',
      glow: 'shadow-rose-950/40',
      ring: 'ring-rose-500/50',
      gradient: 'from-rose-950/60 via-rose-900/30 to-slate-900/60',
    },
    urgencyText: 'Critical Over-Threshold — Incident Active or Pending',
    actionGuidance: 'Threshold exceeded. Immediate intervention or scaling necessary to clear backlog.',
  },
};

/**
 * Calculates the severity tier based on queue length compared to threshold,
 * incorporating alert state context (e.g. active breach = critical, predicted breach = at least high).
 */
export function calculateSeverityTier(
  count: number,
  threshold: number,
  state?: AlertState
): SeverityTier {
  if (state === 'active_breach') {
    return 'critical';
  }

  const safeThreshold = threshold > 0 ? threshold : 1;
  const ratio = count / safeThreshold;

  if (ratio >= 1.0) {
    return 'critical';
  }

  // If predicted breach is occurring, urgency is elevated to at least High
  if (state === 'predicted_breach') {
    return 'high';
  }

  if (ratio >= 0.8) {
    return 'high';
  }

  if (ratio >= 0.5) {
    return 'medium';
  }

  return 'low';
}

/**
 * Formats ratio as percentage of threshold (e.g. 84.5%)
 */
export function getThresholdPercentage(count: number, threshold: number): number {
  if (threshold <= 0) return count > 0 ? 100 : 0;
  return Math.round((count / threshold) * 1000) / 10;
}
