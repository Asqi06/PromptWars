'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Moon,
  Printer,
  Share2,
  ShieldAlert,
  Sparkles,
  Thermometer,
  UserPlus,
  Volume2,
  Wind,
} from 'lucide-react';
import type { FamilyProfile, RoomProfile } from '@saanssaathi/schemas';
import { computeExposureWithUncertainty } from '@saanssaathi/engine';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { BreathRing } from '@/components/BreathRing';
import { ImpactReceiptCard } from '@/components/ImpactReceiptCard';
import { InlineAiCopilotCard } from '@/components/InlineAiCopilotCard';
import { OnboardingModal } from '@/components/OnboardingModal';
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

function getAirMeter(pm25: number, isHi: boolean) {
  if (pm25 <= 30) {
    return {
      pct: 12,
      label: isHi ? 'अच्छी हवा (Safe)' : 'Good Air',
      badge: 'bg-emerald-700 text-white',
      border: 'border-emerald-400 bg-emerald-50/70',
      summary: isHi
        ? 'आज हवा साफ़ है — बाहर टहलना और खिड़कियाँ खोलना सुरक्षित है।'
        : 'Air is clean today — normal outdoor walks and open windows are safe.',
      Icon: CheckCircle2,
    };
  }
  if (pm25 <= 90) {
    return {
      pct: 42,
      label: isHi ? 'मध्यम हवा (Be Careful)' : 'Moderate Air',
      badge: 'bg-amber-700 text-white',
      border: 'border-amber-400 bg-amber-50/70',
      summary: isHi
        ? 'अस्थमा वाले बच्चे और बुजुर्ग तेज़ कसरत से बचें।'
        : 'Sensitive children and elders should avoid heavy outdoor exertion.',
      Icon: AlertTriangle,
    };
  }
  if (pm25 <= 250) {
    return {
      pct: 76,
      label: isHi ? 'खराब हवा — N95 पहनें' : 'Poor Air — Wear N95',
      badge: 'bg-orange-800 text-white',
      border: 'border-orange-400 bg-orange-50/70',
      summary: isHi
        ? 'बाहर जाते समय फ़िटेड N95 पहनें और खिड़की सिर्फ़ दोपहर के साफ समय में खोलें।'
        : 'Wear a fitted N95 outdoors and open windows only during the afternoon dip.',
      Icon: AlertTriangle,
    };
  }
  return {
    pct: 95,
    label: isHi ? 'गंभीर हवा — घर में रहें' : 'Severe Air — Stay Indoors',
    badge: 'bg-red-800 text-white',
    border: 'border-red-500 bg-red-50/80',
    summary: isHi
      ? 'खिड़की-दरवाज़े बंद रखें, प्यूरीफायर चलाएँ और बाहर जाने से बचें।'
      : 'Keep doors and windows sealed, run filtration indoors, and avoid outdoor trips.',
    Icon: ShieldAlert,
  };
}

function formatProviderBadge(provider: string, sourceQuality: string, offline: boolean): string {
  if (offline) return 'Offline Saved Plan';
  if (sourceQuality === 'estimated') return 'Estimated Baseline';
  if (provider.toLowerCase().includes('openaq')) return 'Live Open-Meteo + OpenAQ';
  return 'Live Open-Meteo';
}

export default function DashboardPage() {
  const { profile, room, dict, language } = useAppContext();
  const [showCigAnalogy, setShowCigAnalogy] = useState(false);
  const [showChart, setShowChart] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  // Interactive "What if I do this today?" toggles — recalculates LIVE via @saanssaathi/engine!
  const [actMaskShift, setActMaskShift] = useState(true);
  const [actWindowTiming, setActWindowTiming] = useState(true);
  const [actIndoorClean, setActIndoorClean] = useState(false);

  const { data, loading, offlineFallback } = usePlanData(profile, room, showCigAnalogy);
  const isHi = language === 'hi';

  // Live recalculated exposure when user ticks/unticks actions on the dashboard
  const simulatedExposure = useMemo(() => {
    if (!data) return null;
    const bestHour = data.plan.bestVentilationWindow.startHour;
    const nextProfile: FamilyProfile = actMaskShift
      ? {
          ...profile,
          members: profile.members.map((m) => ({ ...m, defaultMask: 'n95_fitted' })),
          routine: profile.routine.map((s) =>
            s.environment !== 'indoor'
              ? {
                  ...s,
                  startHour: s.flexible ? bestHour : s.startHour,
                  endHour: s.flexible ? Math.min(24, bestHour + 1) : s.endHour,
                  mask: 'n95_fitted',
                }
              : s,
          ),
        }
      : profile;

    const nextRoom: RoomProfile = {
      ...room,
      windowsOpenHours: actWindowTiming ? [bestHour] : room.windowsOpenHours,
      cadrM3h: actIndoorClean ? Math.max(room.cadrM3h, 360) : room.cadrM3h,
      hasExhaustFan: actIndoorClean ? true : room.hasExhaustFan,
      usesIncenseOrCoil: actIndoorClean ? false : room.usesIncenseOrCoil,
    };

    return computeExposureWithUncertainty(nextProfile, data.forecast, nextRoom, {
      samples: 120,
      seed: 20261126,
      includeCigaretteAnalogy: showCigAnalogy,
    });
  }, [data, profile, room, actMaskShift, actWindowTiming, actIndoorClean, showCigAnalogy]);

  const meter = data ? getAirMeter(data.airNow.pm25, isHi) : null;
  const MeterIcon = meter?.Icon ?? Wind;

  const primaryBaseline = data?.exposure.members[0];
  const primarySimulated = simulatedExposure?.members[0];
  const liveSavedPct =
    primaryBaseline && primarySimulated && primaryBaseline.doseUg.p50 > 0
      ? Math.max(
          0,
          Math.round(
            ((primaryBaseline.doseUg.p50 - primarySimulated.doseUg.p50) /
              primaryBaseline.doseUg.p50) *
              100,
          ),
        )
      : 0;

  const tomorrowOutlook = useMemo(() => {
    if (!data || data.forecast.hourly.length < 36) return null;
    const tomorrowHours = data.forecast.hourly.slice(24, 48);
    if (tomorrowHours.length === 0) return null;
    const tomorrowPeak = Math.round(Math.max(...tomorrowHours.map((h) => h.pm25)));
    const morningSlots = tomorrowHours.filter((h) => h.hourOfDay >= 7 && h.hourOfDay <= 9);
    const morningMean =
      morningSlots.length > 0
        ? Math.round(morningSlots.reduce((s, h) => s + h.pm25, 0) / morningSlots.length)
        : tomorrowPeak;
    const cleanest = tomorrowHours.reduce((best, cur) => (cur.pm25 < best.pm25 ? cur : best));
    const deltaPeak = tomorrowPeak - Math.round(data.plan.peakOutdoorPm25);
    return {
      tomorrowPeak,
      morningMean,
      cleanestHour: cleanest.hourOfDay,
      cleanestPm25: Math.round(cleanest.pm25),
      deltaPeak,
    };
  }, [data]);

  function handleCopyWhatsAppBrief() {
    if (!data || !meter || !primaryBaseline || !primarySimulated) return;
    const winStart = formatHourAmPm(data.plan.bestVentilationWindow.startHour);
    const winEnd = formatHourAmPm(data.plan.bestVentilationWindow.endHour);
    const safeHr = formatHourAmPm(data.plan.safestOutdoorHour.hourOfDay);
    const lines = [
      `*SaansSaathi Family Air Brief — ${profile.cityLabel}*`,
      `Outdoor PM2.5: ${Math.round(data.airNow.pm25)} µg/m³ (${meter.label})`,
      `Best Window Opening: ${winStart} – ${winEnd}`,
      `Safest Outdoor Hour: ${safeHr}`,
      `${primaryBaseline.name}'s 24h Inhaled Dose: ${Math.round(primaryBaseline.doseUg.p50)} µg → ${Math.round(primarySimulated.doseUg.p50)} µg (-${liveSavedPct}%)`,
      tomorrowOutlook
        ? `Tomorrow Morning (7–9 AM) Forecast: ~${tomorrowOutlook.morningMean} µg/m³ (Cleanest: ${formatHourAmPm(tomorrowOutlook.cleanestHour)})`
        : '',
      `Verified by SaansSaathi Exposure Physics Engine (WHO 2021 15 µg/m³ benchmark).`,
    ].filter(Boolean);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(lines.join('\n'));
    }
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2500);
  }

  function handleListen() {
    if (!data || !meter) return;
    const winStart = formatHourAmPm(data.plan.bestVentilationWindow.startHour);
    const winEnd = formatHourAmPm(data.plan.bestVentilationWindow.endHour);
    const spoken = isHi
      ? `${profile.cityLabel} में अभी PM2.5 ${Math.round(data.airNow.pm25)} है। ${meter.summary} खिड़की खोलने का सबसे सही समय ${winStart} से ${winEnd} है।`
      : `In ${profile.cityLabel}, outdoor PM2.5 is ${Math.round(data.airNow.pm25)}. ${meter.summary} Best window opening time is ${winStart} to ${winEnd}.`;
    speakText(spoken, language);
  }

  const chartData =
    data?.plan.hourlySlots.map((slot) => ({
      label: `${String(slot.hourOfDay).padStart(2, '0')}:00`,
      outdoor: slot.outdoorPm25,
      indoor: slot.indoorPm25,
    })) ?? [];

  const activeCount = [actMaskShift, actWindowTiming, actIndoorClean].filter(Boolean).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 1. CLEAN TOP AIR VERDICT & VISUAL METER */}
        <section
          className={`rounded-3xl border-2 p-5 shadow-sm sm:p-6 ${
            meter ? meter.border : 'border-border bg-surface'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold ${
                    meter ? meter.badge : 'bg-accent text-white'
                  }`}
                >
                  <MeterIcon className="h-4 w-4" aria-hidden="true" />
                  <span>{meter ? meter.label : dict.physicsBadge}</span>
                </span>
                {data && (
                  <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-ink">
                    {formatProviderBadge(
                      data.airNow.provider,
                      data.airNow.sourceQuality,
                      offlineFallback,
                    )}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {dict.heroTitle}
              </h1>
              <p className="text-base font-medium text-ink/90">
                {meter ? meter.summary : dict.heroSubtitle}
              </p>
            </div>

            {data && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleListen}
                  className="tap-target inline-flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-bold text-white hover:opacity-90"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  <span>{dict.listenSummary}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyWhatsAppBrief}
                  className="tap-target inline-flex items-center gap-1.5 rounded-2xl border-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
                >
                  <Share2 className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>{copiedBrief ? 'Copied for WhatsApp!' : 'Share Brief'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => typeof window !== 'undefined' && window.print()}
                  aria-label="Print or save PDF family plan"
                  className="tap-target inline-flex items-center gap-1.5 rounded-2xl border-2 border-border bg-white px-3.5 py-3 text-sm font-bold text-ink hover:border-accent"
                >
                  <Printer className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="tap-target inline-flex items-center gap-2 rounded-2xl border-2 border-border bg-white px-4 py-3 text-sm font-bold text-ink hover:border-accent"
                >
                  <UserPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>Edit Family / City</span>
                </button>
              </div>
            )}
          </div>

          {/* Visual PM2.5 Bar + Live Weather Metrics */}
          {data && meter && (
            <div className="mt-5 grid items-center gap-4 rounded-2xl bg-white/90 p-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-ink">
                    {Math.round(data.airNow.pm25)}
                  </span>
                  <span className="text-sm font-semibold text-muted">µg/m³ PM2.5 outdoors</span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-600 via-amber-500 to-red-800">
                  <div
                    className="h-2.5 w-2 rounded-full border border-white bg-ink"
                    style={{ marginLeft: `${Math.min(96, meter.pct)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 text-sm sm:col-span-7">
                <div>
                  <div className="text-xs font-semibold text-muted">{dict.bestWindowLabel}</div>
                  <div className="font-extrabold text-accent">
                    {formatHourAmPm(data.plan.bestVentilationWindow.startHour)} –{' '}
                    {formatHourAmPm(data.plan.bestVentilationWindow.endHour)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-muted">Safest Outdoor Hour</div>
                  <div className="font-extrabold text-ink">
                    {formatHourAmPm(data.plan.safestOutdoorHour.hourOfDay)}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-bold text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-4 w-4 text-accent" aria-hidden="true" />
                    {data.airNow.windSpeedKmh} km/h
                  </span>
                  {data.airNow.temperatureC !== undefined && (
                    <span className="inline-flex items-center gap-1">
                      <Thermometer className="h-4 w-4 text-accent" aria-hidden="true" />
                      {Math.round(data.airNow.temperatureC)}°C
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {data?.plan.emergencyTriggered && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-red-600 bg-white px-4 py-3 text-sm text-red-950"
            >
              <span className="flex items-center gap-2 font-bold">
                <ShieldAlert className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                Severe smog peak ({data.plan.peakOutdoorPm25} µg/m³) forecast today.
              </span>
              <Link
                href="/emergency"
                className="tap-target inline-flex items-center gap-1 rounded-xl bg-red-800 px-4 py-2 text-xs font-bold text-white"
              >
                Open Emergency Checklist <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {data && data.fires.length > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/90 px-3.5 py-2 text-xs font-bold text-amber-950">
              <Flame className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>
                NASA FIRMS: {data.fires.length} upwind fire hotspot(s) (nearest{' '}
                {data.fires[0]!.distanceKm} km {data.fires[0]!.bearing})
              </span>
            </div>
          )}
        </section>

        {loading && !data ? (
          <div className="grid gap-6 lg:grid-cols-12" aria-busy="true">
            <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-7" />
            <div className="h-80 animate-pulse rounded-2xl border border-border bg-surface lg:col-span-5" />
          </div>
        ) : data && simulatedExposure ? (
          <>
            {/* 2. INTERACTIVE 2-COLUMN WORKSPACE */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* LEFT: INTERACTIVE "WHAT IF I DO THIS?" LIVE SIMULATOR */}
              <section
                aria-labelledby="interactive-plan-heading"
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="interactive-plan-heading" className="text-xl font-extrabold text-ink">
                      {isHi ? 'आज के कदम चुनें (लाइव असर देखें)' : 'Check Off Today’s Steps (Live Impact)'}
                    </h2>
                    <p className="text-sm text-muted">
                      Tick any step below — your family’s Breath Budget recalculates live using our
                      physics engine.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-950">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {activeCount > 0 && liveSavedPct > 0
                      ? `Saving ~${liveSavedPct}% dose today`
                      : 'Tick steps to reduce dose'}
                  </span>
                </div>

                {/* Live Before vs After Strip */}
                {primaryBaseline && primarySimulated && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-sm">
                    <span className="font-semibold text-ink">
                      {primaryBaseline.name}’s 24h inhaled PM2.5:
                    </span>
                    <span className="font-extrabold text-ink">
                      <span className={liveSavedPct > 0 ? 'text-muted line-through' : ''}>
                        {Math.round(primaryBaseline.doseUg.p50)} µg
                      </span>
                      {liveSavedPct > 0 && (
                        <span className="ml-2 text-accent">
                          → {Math.round(primarySimulated.doseUg.p50)} µg (-{liveSavedPct}%)
                        </span>
                      )}
                    </span>
                  </div>
                )}

                {/* 3 Interactive Real Physics Checkboxes */}
                <div className="space-y-2.5">
                  {[
                    {
                      checked: actMaskShift,
                      toggle: () => setActMaskShift((v) => !v),
                      title: isHi
                        ? 'बाहर जाते समय फ़िटेड N95 पहनें और टहलने का समय दोपहर में रखें'
                        : 'Wear fitted N95 outdoors & shift walks to the cleanest hour',
                      detail: `Safest outdoor time: ${formatHourAmPm(data.plan.safestOutdoorHour.hourOfDay)}`,
                    },
                    {
                      checked: actWindowTiming,
                      toggle: () => setActWindowTiming((v) => !v),
                      title: isHi
                        ? `खिड़की सिर्फ़ ${formatHourAmPm(data.plan.bestVentilationWindow.startHour)}–${formatHourAmPm(data.plan.bestVentilationWindow.endHour)} खोलें`
                        : `Open windows ONLY ${formatHourAmPm(data.plan.bestVentilationWindow.startHour)} – ${formatHourAmPm(data.plan.bestVentilationWindow.endHour)}`,
                      detail: 'Avoids morning & night smog inversion spikes indoors.',
                    },
                    {
                      checked: actIndoorClean,
                      toggle: () => setActIndoorClean((v) => !v),
                      title: isHi
                        ? 'रसोई का एग्जॉस्ट + प्यूरीफायर चलाएँ और अगरबत्ती/कॉइल बंद रखें'
                        : 'Run kitchen exhaust + bedroom purifier & skip agarbatti/coils',
                      detail: 'Cuts indoor cooking & smoke spikes by ~55%+.',
                    },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.toggle}
                      aria-pressed={item.checked}
                      className={`tap-target flex w-full items-start gap-3.5 rounded-2xl border-2 p-4 text-left transition ${
                        item.checked
                          ? 'border-accent bg-emerald-50/40'
                          : 'border-border bg-canvas hover:border-accent/60'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 ${
                          item.checked
                            ? 'border-accent bg-accent text-white'
                            : 'border-muted bg-white'
                        }`}
                      >
                        {item.checked && <Check className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-ink">{item.title}</span>
                        <span className="block text-xs text-muted">{item.detail}</span>
                      </span>
                    </button>
                  ))}
                </div>

                {/* Expandable Proof / Impact Receipts */}
                <div className="space-y-2.5 pt-2">
                  {data.plan.recommendations.map((rec) => (
                    <ImpactReceiptCard key={rec.receipt.id} receipt={rec.receipt} />
                  ))}
                </div>
              </section>

              {/* RIGHT: FAMILY BREATH BUDGET */}
              <section
                aria-label="Family Breath Budget"
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-ink">
                      {profile.label}
                    </h2>
                    <p className="text-xs text-muted">{dict.whoBenchmarkNote}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="tap-target rounded-xl border border-border bg-canvas px-3 text-xs font-bold text-accent hover:border-accent"
                  >
                    + Add / Edit
                  </button>
                </div>

                <div className="space-y-3">
                  {simulatedExposure.members.map((member) => (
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

                <label className="tap-target flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-canvas px-3.5 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={showCigAnalogy}
                    onChange={(e) => setShowCigAnalogy(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>{dict.cigToggleLabel}</span>
                </label>
              </section>
            </div>

            {/* 3. INLINE GEMINI AI COPILOT WITH LIVE TOOL-CALL TRACE */}
            <InlineAiCopilotCard />

            {/* 4. 48-HOUR EVENING-BEFORE NUDGE: TODAY VS TOMORROW */}
            {tomorrowOutlook && (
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
                    {tomorrowOutlook.tomorrowPeak}{' '}
                    <span className="text-sm font-semibold text-muted">µg/m³</span>
                  </p>
                  <p className="text-xs font-semibold text-muted">
                    {tomorrowOutlook.deltaPeak > 10
                      ? `↑ ${tomorrowOutlook.deltaPeak} µg/m³ worse than today — prep N95 & seal windows tonight.`
                      : tomorrowOutlook.deltaPeak < -10
                        ? `↓ ${Math.abs(tomorrowOutlook.deltaPeak)} µg/m³ cleaner than today.`
                        : 'Similar smog level to today — follow the afternoon dip window.'}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-canvas p-4">
                  <div className="text-xs font-bold text-muted">Tomorrow School Run (7–9 AM)</div>
                  <div className="mt-1 text-xl font-extrabold text-ink">
                    ~{tomorrowOutlook.morningMean} µg/m³
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {tomorrowOutlook.morningMean > 120
                      ? 'Pack a fitted child N95/KF94 tonight and delay outdoor play.'
                      : tomorrowOutlook.morningMean > 60
                        ? 'Moderate haze — sensitive kids should avoid running outdoors.'
                        : 'Comfortable morning air for school commute.'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="text-xs font-bold text-emerald-900">Tomorrow’s Cleanest Window</div>
                  <div className="mt-1 text-xl font-extrabold text-accent">
                    {formatHourAmPm(tomorrowOutlook.cleanestHour)}
                  </div>
                  <p className="mt-1 text-xs text-emerald-950">
                    Forecast dips to ~{tomorrowOutlook.cleanestPm25} µg/m³ — best hour to cross-ventilate
                    rooms and take short walks.
                  </p>
                </div>
              </section>
            )}

            {/* 5. 24-HOUR AIR TIMELINE */}
            <section
              aria-label="24-Hour Air Quality Timeline"
              className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-extrabold text-ink">
                    <CalendarClock className="h-5 w-5 text-accent" aria-hidden="true" />
                    <span>Next 24 Hours — Outdoor vs Indoor Air</span>
                  </h2>
                  <p className="text-sm text-muted">
                    Watch how smog dips in the afternoon when wind &amp; mixing height rise.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChart((v) => !v)}
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3.5 text-xs font-bold text-ink"
                >
                  <span>{showChart ? 'Collapse Chart' : 'Show Chart'}</span>
                  {showChart ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showChart && (
                <AccessibleChart
                  title="24-Hour Outdoor vs Indoor PM2.5 Forecast"
                  summary={`Peak outdoor PM2.5 ${data.plan.peakOutdoorPm25} µg/m³. Best ventilation window ${formatHourAmPm(data.plan.bestVentilationWindow.startHour)} to ${formatHourAmPm(data.plan.bestVentilationWindow.endHour)}.`}
                  data={chartData}
                  series={[
                    { key: 'outdoor', label: 'Outdoor PM2.5 (µg/m³)', color: '#C2410C' },
                    { key: 'indoor', label: 'Your Room PM2.5 (µg/m³)', color: '#0F6B5E' },
                  ]}
                />
              )}
            </section>
          </>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-6 text-center">
            <Clock className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
            <p className="mt-2 text-base font-semibold text-ink">
              Could not reach live air servers. Check your connection or tap Change City above.
            </p>
          </div>
        )}
      </div>

      <OnboardingModal open={editOpen} onClose={() => setEditOpen(false)} />
    </AppShell>
  );
}
