'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { AgeGroup, UncertaintyRange } from '@saanssaathi/schemas';

export interface BreathRingProps {
  name: string;
  ageGroup: AgeGroup;
  budgetTier: 'standard' | 'sensitive' | 'high_risk';
  whoPercentP50: number;
  doseRange: UncertaintyRange;
  whoBudgetUg: number;
  status: 'safe' | 'watch' | 'high' | 'severe';
  equivalent24hPm25: number;
  showCigaretteAnalogy?: boolean;
}

const STATUS_META = {
  safe: {
    label: 'Safe',
    stroke: '#0F6B5E',
    badgeBg: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    Icon: CheckCircle2,
  },
  watch: {
    label: 'Watch',
    stroke: '#B45309',
    badgeBg: 'bg-amber-50 text-amber-950 border-amber-400',
    Icon: Info,
  },
  high: {
    label: 'High',
    stroke: '#C2410C',
    badgeBg: 'bg-orange-50 text-orange-950 border-orange-400',
    Icon: AlertTriangle,
  },
  severe: {
    label: 'Severe',
    stroke: '#991B1B',
    badgeBg: 'bg-red-50 text-red-950 border-red-400',
    Icon: ShieldAlert,
  },
} as const;

export function BreathRing(props: BreathRingProps) {
  const meta = STATUS_META[props.status];
  const StatusIcon = meta.Icon;
  const clampedPct = Math.min(100, Math.max(4, props.whoPercentP50 / 4));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedPct / 100);
  const cigEq = (props.equivalent24hPm25 / 22).toFixed(1);

  return (
    <article
      className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-sm"
      aria-label={`${props.name} breath budget: ${Math.round(props.whoPercentP50)} percent of WHO 24h guideline, status ${meta.label}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-ink">{props.name}</h3>
          <p className="text-xs capitalize text-muted">
            {props.ageGroup} ·{' '}
            {props.budgetTier === 'high_risk'
              ? 'High-sensitivity tier'
              : props.budgetTier === 'sensitive'
                ? 'Sensitive tier'
                : 'Standard tier'}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.badgeBg}`}
        >
          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </div>

      <div className="my-4 flex items-center gap-5">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
            <circle cx="52" cy="52" r={radius} fill="none" stroke="#E5E2DA" strokeWidth="10" />
            <circle
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke={meta.stroke}
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold text-ink">{Math.round(props.whoPercentP50)}%</span>
            <span className="text-[11px] font-medium text-muted">of WHO</span>
          </div>
        </div>

        <dl className="space-y-1.5 text-sm">
          <div>
            <dt className="text-xs text-muted">Modelled 24h dose (p10–p90)</dt>
            <dd className="font-semibold text-ink">
              {Math.round(props.doseRange.p50)} µg{' '}
              <span className="font-normal text-muted">
                ({Math.round(props.doseRange.p10)}–{Math.round(props.doseRange.p90)})
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">WHO daily budget</dt>
            <dd className="font-medium text-ink">{Math.round(props.whoBudgetUg)} µg PM2.5</dd>
          </div>
        </dl>
      </div>

      {props.showCigaretteAnalogy && (
        <div className="mt-1 rounded-xl border border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
          <p className="font-semibold">~{cigEq} cigarettes/day rough equivalent</p>
          <p className="text-[11px] text-amber-900">
            Communication analogy (Berkeley Earth ~22 µg/m³ ≈ 1/day) — not a medical claim.
          </p>
        </div>
      )}
    </article>
  );
}
