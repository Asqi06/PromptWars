'use client';

import React from 'react';
import { Moon } from 'lucide-react';
import { formatHourAmPm, type TomorrowOutlook } from '@/lib/air-display';

export function TomorrowNudgeCard({ outlook }: { outlook: TomorrowOutlook }) {
  return (
    <section
      aria-label="Tomorrow Evening-Before Smog Nudge"
      className="grid gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:grid-cols-3"
    >
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-accent">
          <Moon className="h-4 w-4" aria-hidden="true" />
          <span>Evening-Before Nudge (48h)</span>
        </span>
        <h2 className="text-lg font-extrabold text-ink">Tomorrow’s Peak PM2.5</h2>
        <p className="text-2xl font-extrabold text-ink">
          {outlook.tomorrowPeak} <span className="text-sm font-semibold text-muted">µg/m³</span>
        </p>
        <p className="text-xs font-semibold text-muted">
          {outlook.deltaPeak > 10
            ? `↑ ${outlook.deltaPeak} µg/m³ worse than today — prep N95 & seal windows tonight.`
            : outlook.deltaPeak < -10
              ? `↓ ${Math.abs(outlook.deltaPeak)} µg/m³ cleaner than today.`
              : 'Similar smog level to today — follow the afternoon dip window.'}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-canvas p-4">
        <div className="text-xs font-bold text-muted">Tomorrow School Run (7–9 AM)</div>
        <div className="mt-1 text-xl font-extrabold text-ink">~{outlook.morningMean} µg/m³</div>
        <p className="mt-1 text-xs text-muted">
          {outlook.morningMean > 120
            ? 'Pack a fitted child N95/KF94 tonight and delay outdoor play.'
            : outlook.morningMean > 60
              ? 'Moderate haze — sensitive kids should avoid running outdoors.'
              : 'Comfortable morning air for school commute.'}
        </p>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
        <div className="text-xs font-bold text-emerald-900">Tomorrow’s Cleanest Window</div>
        <div className="mt-1 text-xl font-extrabold text-accent">
          {formatHourAmPm(outlook.cleanestHour)}
        </div>
        <p className="mt-1 text-xs text-emerald-950">
          Forecast dips to ~{outlook.cleanestPm25} µg/m³ — best hour to cross-ventilate rooms and
          take short walks.
        </p>
      </div>
    </section>
  );
}
