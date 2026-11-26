'use client';

import React, { useState } from 'react';
import { AlertOctagon, Bell, CheckSquare, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { SymptomRedFlagChecker } from '@/components/SymptomRedFlagChecker';
import { usePlanData } from '@/lib/use-plan-data';

const CHECKLIST_ITEMS = [
  'Seal outer doors and windows; place damp towels along wide door gaps if frames are leaky.',
  'Run air purifier (or DIY Corsi-Rosenthal box) continuously on medium-high in the family bedroom.',
  'Cancel all outdoor sports, jogging, and morning walks — move children and elders strictly indoors.',
  'Use a well-fitted N95/KF94 respirator for any unavoidable outdoor commute (never mask kids under 2).',
  'Pause agarbatti, dhoop, candles, mosquito coils, and deep-frying; run kitchen exhaust 20 min post-cooking.',
  'Keep prescribed asthma/COPD rescue inhalers accessible and follow your doctor’s written action plan.',
];

export default function EmergencyPage() {
  const { profile, room, dict } = useAppContext();
  const { data } = usePlanData(profile, room);
  const [checked, setChecked] = useState<boolean[]>(CHECKLIST_ITEMS.map(() => false));
  const [nudgeStatus, setNudgeStatus] = useState<string>('');

  function toggleItem(index: number) {
    setChecked((prev) => prev.map((v, i) => (i === index ? !v : v)));
  }

  async function enableEveningNudge() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNudgeStatus('Browser notifications unavailable — evening plan preview is shown on Home.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('SaansSaathi Evening-Before Nudge', {
        body: `Tomorrow's peak PM2.5 in ${profile.cityLabel}: ${data?.plan.peakOutdoorPm25 ?? 260} µg/m³. Open windows only ${data?.plan.bestVentilationWindow.startHour ?? 13}:00–${data?.plan.bestVentilationWindow.endHour ?? 15}:00.`,
      });
      setNudgeStatus('Evening-before severe smog alert enabled!');
    } else {
      setNudgeStatus('Notification permission declined — check Home each evening for next-day plan.');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border-2 border-red-400 bg-red-50/70 p-5 text-red-950">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                <AlertOctagon className="h-6 w-6 text-red-700" aria-hidden="true" />
                <span>{dict.emergencyHeading}</span>
              </h1>
              <p className="mt-1 text-sm text-red-900">
                Calm, actionable one-screen protocol for severe smog episodes (PM2.5 &ge; 250 µg/m³).
                Current peak forecast in {profile.cityLabel}:{' '}
                <strong>{data?.plan.peakOutdoorPm25 ?? '—'} µg/m³</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={enableEveningNudge}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-red-800 px-4 py-2 text-xs font-semibold text-white hover:bg-red-900"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Enable Evening-Before Nudge</span>
            </button>
          </div>
          {nudgeStatus && (
            <p role="status" className="mt-2 text-xs font-semibold text-red-900">
              {nudgeStatus}
            </p>
          )}
        </header>

        <section
          aria-label="Severe Smog Checklist"
          className="rounded-2xl border border-border bg-surface p-5"
        >
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
            <CheckSquare className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>6-Step Home Shield Protocol</span>
          </h2>
          <ul className="space-y-2.5">
            {CHECKLIST_ITEMS.map((item, idx) => (
              <li key={idx}>
                <label className="tap-target flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-canvas p-3.5 text-sm">
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={() => toggleItem(idx)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
                  />
                  <span className={checked[idx] ? 'line-through text-muted' : 'text-ink'}>
                    {item}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <SymptomRedFlagChecker />

        <div className="flex items-start gap-2 rounded-xl border border-border bg-surface p-4 text-xs text-muted">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <p>
            Medical boundary: SaansSaathi provides modelled exposure guidance only. For chest pain,
            persistent wheezing, blue lips, or severe breathlessness, call 108 / 112 immediately.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
