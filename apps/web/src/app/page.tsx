'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Home as HomeIcon,
  ShieldAlert,
  Volume2,
  Wind,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { BreathRing } from '@/components/BreathRing';
import { ImpactReceiptCard } from '@/components/ImpactReceiptCard';
import { usePlanData } from '@/lib/use-plan-data';
import { speakText } from '@/lib/voice';

const AccessibleChart = dynamic(
  () => import('@/components/AccessibleChart').then((m) => m.AccessibleChart),
  { ssr: false },
);

function formatHourAmPm(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:00 ${suffix}`;
}

function getAirVerdict(pm25: number, lang: string) {
  if (pm25 <= 30) {
    return {
      tone: 'border-emerald-400 bg-emerald-50 text-emerald-950',
      badge: lang === 'hi' ? 'हवा साफ़ है' : 'Air is Clean',
      advice:
        lang === 'hi'
          ? 'बाहर टहलना और खिड़की खोलना सुरक्षित है।'
          : 'Safe for normal outdoor walks and open windows.',
      Icon: CheckCircle2,
    };
  }
  if (pm25 <= 90) {
    return {
      tone: 'border-amber-400 bg-amber-50 text-amber-950',
      badge: lang === 'hi' ? 'हवा थोड़ी खराब है' : 'Air is Moderate — Be Careful',
      advice:
        lang === 'hi'
          ? 'बच्चे और बुजुर्ग सुबह-शाम भारी कसरत से बचें।'
          : 'Sensitive kids and elders should keep outdoor time gentle.',
      Icon: AlertTriangle,
    };
  }
  if (pm25 <= 250) {
    return {
      tone: 'border-orange-400 bg-orange-50 text-orange-950',
      badge: lang === 'hi' ? 'हवा खराब है — बाहर N95 पहनें' : 'Air is Poor — Wear N95 Outside',
      advice:
        lang === 'hi'
          ? 'घर के अंदर रहें और खिड़की सिर्फ दोपहर के सबसे साफ समय में खोलें।'
          : 'Stay indoors as much as possible and open windows only in the afternoon dip.',
      Icon: AlertTriangle,
    };
  }
  return {
    tone: 'border-red-500 bg-red-50 text-red-950',
    badge: lang === 'hi' ? 'हवा बहुत गंभीर है — घर के अंदर रहें' : 'Air is Severe — Stay Indoors',
    advice:
      lang === 'hi'
        ? 'दरवाज़े-खिड़कियाँ बंद रखें, प्यूरीफायर चलाएँ और बाहर जाने से बचें।'
        : 'Keep doors and windows shut, run your purifier, and avoid outdoor trips.',
    Icon: ShieldAlert,
  };
}

export default function HomePage() {
  const { profile, room, dict, language } = useAppContext();
  const [showCigAnalogy, setShowCigAnalogy] = useState(false);
  const [showHourlyChart, setShowHourlyChart] = useState(false);
  const { data, loading, offlineFallback } = usePlanData(profile, room, showCigAnalogy);

  const verdict = data ? getAirVerdict(data.airNow.pm25, language) : null;
  const VerdictIcon = verdict?.Icon ?? Wind;

  function handleReadAloud() {
    if (!data || !verdict) return;
    const winStart = formatHourAmPm(data.plan.bestVentilationWindow.startHour);
    const winEnd = formatHourAmPm(data.plan.bestVentilationWindow.endHour);
    const spoken =
      language === 'hi'
        ? `${profile.cityLabel} में अभी ${verdict.badge}। ${verdict.advice} खिड़की खोलने का सबसे सही समय ${winStart} से ${winEnd} है।`
        : `In ${profile.cityLabel} right now: ${verdict.badge}. ${verdict.advice} Best time to open windows is ${winStart} to ${winEnd}.`;
    speakText(spoken, language);
  }

  const chartData =
    data?.plan.hourlySlots.map((slot) => ({
      label: `${String(slot.hourOfDay).padStart(2, '0')}:00`,
      outdoor: slot.outdoorPm25,
      indoor: slot.indoorPm25,
    })) ?? [];

  // Clubbed 4-part simple day guide (Morning / Afternoon / Evening / Night)
  const dayPeriods = data
    ? [
        { label: language === 'hi' ? 'सुबह (6–11 AM)' : 'Morning (6–11 AM)', hours: [6, 7, 8, 9, 10] },
        { label: language === 'hi' ? 'दोपहर (12–4 PM)' : 'Afternoon (12–4 PM)', hours: [12, 13, 14, 15, 16] },
        { label: language === 'hi' ? 'शाम (5–9 PM)' : 'Evening (5–9 PM)', hours: [17, 18, 19, 20, 21] },
        { label: language === 'hi' ? 'रात (10 PM–5 AM)' : 'Night (10 PM–5 AM)', hours: [22, 23, 0, 1, 2, 3, 4, 5] },
      ].map((period) => {
        const matching = data.plan.hourlySlots.filter((s) => period.hours.includes(s.hourOfDay));
        const avg =
          matching.length > 0
            ? Math.round(matching.reduce((a, b) => a + b.outdoorPm25, 0) / matching.length)
            : Math.round(data.airNow.pm25);
        const status =
          avg <= 60 ? 'Best Time' : avg <= 150 ? 'Wear Mask' : 'Stay Indoors';
        const badgeStyle =
          avg <= 60
            ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
            : avg <= 150
              ? 'bg-amber-100 text-amber-950 border-amber-300'
              : 'bg-red-100 text-red-950 border-red-300';
        return { label: period.label, avg, status, badgeStyle };
      })
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 1. BIG CALM VERDICT CARD + 1-TAP READ ALOUD */}
        <section
          className={`rounded-3xl border-2 p-5 shadow-sm sm:p-6 ${
            verdict ? verdict.tone : 'border-border bg-surface text-ink'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-ink">
                <VerdictIcon className="h-4 w-4" aria-hidden="true" />
                <span>{verdict ? verdict.badge : dict.physicsBadge}</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {dict.heroTitle}
              </h1>
              <p className="text-base opacity-90">
                {verdict ? verdict.advice : dict.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {data && (
                <button
                  type="button"
                  onClick={handleReadAloud}
                  className="tap-target inline-flex items-center gap-2 rounded-2xl bg-ink px-5 py-3 text-sm font-bold text-white shadow-sm hover:opacity-90"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  <span>{dict.listenSummary}</span>
                </button>
              )}
            </div>
          </div>

          {data?.plan.emergencyTriggered && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-red-600 bg-white px-4 py-3 text-sm text-red-950"
            >
              <div className="flex items-center gap-2 font-bold">
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                <span>
                  Severe smog today (peak {data.plan.peakOutdoorPm25} µg/m³). Tap for the 6-step
                  safety checklist or emergency help.
                </span>
              </div>
              <Link
                href="/emergency"
                className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-red-800 px-4 py-2 text-sm font-bold text-white hover:bg-red-900"
              >
                <span>Open Help</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {data && data.fires.length > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/85 px-3.5 py-2 text-xs font-semibold text-amber-950">
              <Flame className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>
                Smoke alert: {data.fires.length} nearby crop/biomass fire(s) detected upwind (
                {data.fires[0]!.distanceKm} km {data.fires[0]!.bearing}).
              </span>
            </div>
          )}
        </section>

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-border bg-surface p-5"
              />
            ))}
          </div>
        ) : data ? (
          <>
            {/* 2. THREE BIG QUICK-GLANCE CARDS (ZERO JARGON!) */}
            <section aria-label="Quick daily timings" className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-300 bg-surface p-5 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-bold text-accent">
                  <Wind className="h-5 w-5" aria-hidden="true" />
                  <span>{dict.bestWindowLabel}</span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-ink">
                  {formatHourAmPm(data.plan.bestVentilationWindow.startHour)} –{' '}
                  {formatHourAmPm(data.plan.bestVentilationWindow.endHour)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Keep windows shut the rest of the day.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Clock className="h-5 w-5 text-accent" aria-hidden="true" />
                  <span>Safest Time to Step Out</span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-ink">
                  {formatHourAmPm(data.plan.safestOutdoorHour.hourOfDay)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Lowest outdoor PM2.5 today (~{data.plan.safestOutdoorHour.pm25} µg/m³).
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <HomeIcon className="h-5 w-5 text-accent" aria-hidden="true" />
                  <span>Outdoor Air in {profile.cityLabel}</span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-ink">
                  {Math.round(data.airNow.pm25)}{' '}
                  <span className="text-sm font-normal text-muted">µg/m³ PM2.5</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-accent">
                  {offlineFallback
                    ? 'Saved offline plan'
                    : data.airNow.sourceQuality === 'estimated'
                      ? 'Estimated baseline (live feed unavailable)'
                      : 'Live local air data'}
                </p>
              </div>
            </section>

            {/* 3. WHAT TO DO TODAY — SIMPLE NUMBERED STEPS + IMPACT RECEIPTS */}
            <section className="space-y-4" aria-labelledby="top-actions-heading">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="top-actions-heading" className="text-xl font-bold text-ink">
                  {dict.topActionsHeading}
                </h2>
                <span className="text-xs font-semibold text-muted">{dict.physicsBadge}</span>
              </div>

              <div className="space-y-3">
                {data.plan.recommendations.map((rec, idx) => (
                  <div
                    key={rec.receipt.id}
                    className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-white">
                        {idx + 1}
                      </span>
                      <p className="pt-0.5 text-base font-bold text-ink">
                        {language === 'hi' ? rec.actionHi : rec.action}
                      </p>
                    </div>
                    <ImpactReceiptCard receipt={rec.receipt} defaultOpen={idx === 0} />
                  </div>
                ))}
              </div>
            </section>

            {/* 4. YOUR FAMILY'S BREATH BUDGET */}
            <section className="space-y-3" aria-label="Family Breath Budget rings">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-ink">
                    Your Family ({profile.label})
                  </h2>
                  <p className="text-sm text-muted">{dict.whoBenchmarkNote}</p>
                </div>
                <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={showCigAnalogy}
                    onChange={(e) => setShowCigAnalogy(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>{dict.cigToggleLabel}</span>
                </label>
              </div>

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

            {/* 5. CLUBBED DAY PLANNER (SIMPLE 4-PART TIMELINE + OPTIONAL FULL CHART) */}
            <section
              aria-label="Simple Morning to Night Air Guide"
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
                    <CalendarClock className="h-5 w-5 text-accent" aria-hidden="true" />
                    <span>Morning to Night Air Guide</span>
                  </h2>
                  <p className="text-sm text-muted">
                    At-a-glance plan for when to stay inside and when air clears up.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHourlyChart((v) => !v)}
                  className="tap-target inline-flex items-center gap-2 rounded-xl border border-border bg-canvas px-4 text-sm font-bold text-ink hover:border-accent"
                >
                  <span>{showHourlyChart ? 'Hide 24-Hour Chart' : 'See 24-Hour Chart'}</span>
                  {showHourlyChart ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dayPeriods.map((p) => (
                  <div
                    key={p.label}
                    className={`rounded-2xl border p-4 ${p.badgeStyle}`}
                  >
                    <div className="text-xs font-bold uppercase tracking-wide opacity-80">
                      {p.label}
                    </div>
                    <div className="mt-1 text-lg font-extrabold">{p.status}</div>
                    <div className="mt-0.5 text-xs font-medium">Avg ~{p.avg} µg/m³ PM2.5</div>
                  </div>
                ))}
              </div>

              {showHourlyChart && (
                <div className="pt-2">
                  <AccessibleChart
                    title="24-Hour Outdoor vs Indoor PM2.5 Forecast"
                    summary={`Peak outdoor PM2.5 ${data.plan.peakOutdoorPm25} µg/m³. Best window ${formatHourAmPm(data.plan.bestVentilationWindow.startHour)}–${formatHourAmPm(data.plan.bestVentilationWindow.endHour)}.`}
                    data={chartData}
                    series={[
                      { key: 'outdoor', label: 'Outdoor PM2.5 (µg/m³)', color: '#C2410C' },
                      { key: 'indoor', label: 'Indoor PM2.5 (µg/m³)', color: '#0F6B5E' },
                    ]}
                  />
                </div>
              )}
            </section>
          </>
        ) : (
          <p className="rounded-2xl border border-border bg-surface p-5 text-base text-muted">
            Could not load today’s air data. Check your internet connection or tap Change City above.
          </p>
        )}
      </div>
    </AppShell>
  );
}
