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
import { TomorrowNudgeCard } from '@/components/TomorrowNudgeCard';
import {
  buildWhatsAppFamilyBrief,
  computeTomorrowOutlook,
  formatHourAmPm,
  formatProviderBadge,
  getAirStatusMeta,
} from '@/lib/air-display';
import { usePlanData } from '@/lib/use-plan-data';
import { speakText } from '@/lib/voice';

const AccessibleChart = dynamic(
  () => import('@/components/AccessibleChart').then((m) => m.AccessibleChart),
  { ssr: false },
);

export default function DashboardPage() {
  const { profile, room, dict, language } = useAppContext();
  const [showCigAnalogy, setShowCigAnalogy] = useState(false);
  const [showChart, setShowChart] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const [actMaskShift, setActMaskShift] = useState(true);
  const [actWindowTiming, setActWindowTiming] = useState(true);
  const [actIndoorClean, setActIndoorClean] = useState(false);

  const { data, loading, offlineFallback } = usePlanData(profile, room, showCigAnalogy);
  const isHi = language === 'hi';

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

  const meter = data ? getAirStatusMeta(data.airNow.pm25, isHi) : null;
  const MeterIcon =
    meter?.severity === 'good' || meter?.severity === 'satisfactory'
      ? CheckCircle2
      : meter?.severity === 'severe'
        ? ShieldAlert
        : meter
          ? AlertTriangle
          : Wind;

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

  const tomorrowOutlook = useMemo(
    () => (data ? computeTomorrowOutlook(data.forecast, data.plan.peakOutdoorPm25) : null),
    [data],
  );

  function handleCopyWhatsAppBrief() {
    if (!data || !meter || !primaryBaseline || !primarySimulated) return;
    const text = buildWhatsAppFamilyBrief({
      cityLabel: profile.cityLabel,
      outdoorPm25: data.airNow.pm25,
      statusLabel: meter.label,
      windowStartHour: data.plan.bestVentilationWindow.startHour,
      windowEndHour: data.plan.bestVentilationWindow.endHour,
      safestOutdoorHour: data.plan.safestOutdoorHour.hourOfDay,
      memberName: primaryBaseline.name,
      baselineDoseUg: primaryBaseline.doseUg.p50,
      simulatedDoseUg: primarySimulated.doseUg.p50,
      savedPct: liveSavedPct,
      tomorrowOutlook,
    });
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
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
  const nearestFire = data?.fires[0];

  return (
    <AppShell>
      <div className="space-y-6">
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

          {nearestFire && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/90 px-3.5 py-2 text-xs font-bold text-amber-950">
              <Flame className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>
                NASA FIRMS: {data?.fires.length} upwind fire hotspot(s) (nearest{' '}
                {nearestFire.distanceKm} km {nearestFire.bearing})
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
            <div className="grid gap-6 lg:grid-cols-12">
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

                <div className="space-y-2.5 pt-2">
                  {data.plan.recommendations.map((rec) => (
                    <ImpactReceiptCard key={rec.receipt.id} receipt={rec.receipt} />
                  ))}
                </div>
              </section>

              <section
                aria-label="Family Breath Budget"
                className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-ink">{profile.label}</h2>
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

            <InlineAiCopilotCard />

            {tomorrowOutlook && <TomorrowNudgeCard outlook={tomorrowOutlook} />}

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
