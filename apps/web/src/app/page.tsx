'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  Flame,
  Home as HomeIcon,
  Leaf,
  ShieldAlert,
  Sparkles,
  Wind,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { BreathRing } from '@/components/BreathRing';
import { ImpactReceiptCard } from '@/components/ImpactReceiptCard';
import { usePlanData } from '@/lib/use-plan-data';

export default function HomePage() {
  const { profile, room, dict, language } = useAppContext();
  const [showCigAnalogy, setShowCigAnalogy] = useState(false);
  const { data, loading, offlineFallback } = usePlanData(profile, room, showCigAnalogy);

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-950">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.physicsBadge}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {dict.heroTitle}
              </h1>
              <p className="text-sm text-muted">{dict.heroSubtitle}</p>
            </div>

            {data && (
              <div className="min-w-[200px] rounded-xl border border-border bg-canvas p-4 text-right">
                <div className="text-xs font-medium text-muted">
                  {profile.cityLabel} · <span className="font-mono">{profile.geohash5}</span>
                </div>
                <div className="mt-1 text-2xl font-bold text-ink">
                  {Math.round(data.airNow.pm25)} <span className="text-sm font-normal">µg/m³ PM2.5</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-xs text-muted">
                  <Wind className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>
                    {data.airNow.windSpeedKmh} km/h · BLH {Math.round(data.airNow.boundaryLayerHeightM)} m
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-accent">
                  {offlineFallback
                    ? 'Offline Cached Plan'
                    : data.airNow.sourceQuality === 'live'
                      ? 'Live Open-Meteo'
                      : data.airNow.sourceQuality === 'cached'
                        ? 'Cached Open-Meteo'
                        : 'Estimated Baseline'}
                </div>
              </div>
            )}
          </div>

          {data?.plan.emergencyTriggered && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-400 bg-red-50 px-4 py-3 text-sm text-red-950"
            >
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                <span>
                  Severe smog episode forecast (peak {data.plan.peakOutdoorPm25} µg/m³ PM2.5). Review the
                  one-screen emergency checklist.
                </span>
              </div>
              <Link
                href="/emergency"
                className="tap-target inline-flex items-center gap-1 rounded-lg bg-red-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-900"
              >
                <span>Open Emergency Mode</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          {data && data.fires.length > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950">
              <Flame className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>
                NASA FIRMS: {data.fires.length} biomass fire hotspot(s) detected upwind (nearest{' '}
                {data.fires[0]!.distanceKm} km {data.fires[0]!.bearing}).
              </span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
            <span className="font-medium text-muted">{dict.whoBenchmarkNote}</span>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink">
              <input
                type="checkbox"
                checked={showCigAnalogy}
                onChange={(e) => setShowCigAnalogy(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              <span>{dict.cigToggleLabel}</span>
            </label>
          </div>
        </section>

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-2xl border border-border bg-surface p-5"
              />
            ))}
          </div>
        ) : data ? (
          <>
            <section aria-label="Family Breath Budget rings">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.exposure.members.map((member) => (
                  <BreathRing
                    key={member.memberId}
                    name={member.name}
                    ageGroup={member.ageGroup}
                    budgetTier={member.budgetTier}
                    whoPercentP50={member.whoPercentP50}
                    doseRange={member.doseUg}
                    whoBudgetUg={member.whoBudgetUg}
                    status={member.status}
                    equivalent24hPm25={member.equivalent24hPm25}
                    showCigaretteAnalogy={showCigAnalogy}
                  />
                ))}
              </div>
            </section>

            <section className="space-y-3" aria-labelledby="top-actions-heading">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="top-actions-heading" className="text-lg font-bold text-ink">
                  {dict.topActionsHeading}
                </h2>
                <span className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-semibold text-accent">
                  {dict.bestWindowLabel}: {data.plan.bestVentilationWindow.startHour}:00–
                  {data.plan.bestVentilationWindow.endHour}:00 (avg{' '}
                  {data.plan.bestVentilationWindow.avgOutdoorPm25} µg/m³)
                </span>
              </div>

              <div className="space-y-3">
                {data.plan.recommendations.map((rec, idx) => (
                  <div
                    key={rec.receipt.id}
                    className="space-y-2 rounded-2xl border border-border bg-surface p-4"
                  >
                    <p className="font-semibold text-ink">
                      {idx + 1}. {language === 'hi' ? rec.actionHi : rec.action}
                    </p>
                    <ImpactReceiptCard receipt={rec.receipt} defaultOpen={idx === 0} />
                  </div>
                ))}
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-3" aria-label="Quick tools">
              <Link
                href="/planner"
                className="rounded-2xl border border-border bg-surface p-4 transition hover:border-accent"
              >
                <CalendarClock className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-2 font-semibold text-ink">Smog Day Planner</h3>
                <p className="mt-1 text-xs text-muted">
                  Hour-by-hour PM2.5 + boundary layer ventilation curve & school walk optimizer.
                </p>
              </Link>
              <Link
                href="/room-doctor"
                className="rounded-2xl border border-border bg-surface p-4 transition hover:border-accent"
              >
                <HomeIcon className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-2 font-semibold text-ink">Room Doctor</h3>
                <p className="mt-1 text-xs text-muted">
                  Live indoor mass-balance simulator, purifier CADR check, DIY Corsi-Rosenthal box.
                </p>
              </Link>
              <Link
                href="/swaps"
                className="rounded-2xl border border-border bg-surface p-4 transition hover:border-accent"
              >
                <Leaf className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-2 font-semibold text-ink">Swap Engine · Two Ledgers</h3>
                <p className="mt-1 text-xs text-muted">
                  Honest breakdown: Mera Dose (your lungs) vs Shehar ka Kharcha (city emissions).
                </p>
              </Link>
            </section>
          </>
        ) : (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
            Could not load forecast data. Check your network connection or try switching location.
          </p>
        )}
      </div>
    </AppShell>
  );
}
