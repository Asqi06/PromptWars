'use client';

import React, { useState } from 'react';
import { AlertOctagon, Bell, CheckSquare, PhoneCall, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { SymptomRedFlagChecker } from '@/components/SymptomRedFlagChecker';
import { usePlanData } from '@/lib/use-plan-data';

const CHECKLIST_ITEMS = [
  'Close all outer doors and windows; place a damp cloth at wide door gaps.',
  'Turn ON your air purifier (or DIY Corsi-Rosenthal box) in the bedroom.',
  'Cancel outdoor walks and sports — keep kids and elders comfortably indoors.',
  'Wear a snug N95 / KF94 mask if you must step outside (never mask children under 2).',
  'Avoid agarbatti, dhoop, mosquito coils, and deep-frying; run kitchen exhaust.',
  'Keep prescribed asthma or COPD inhalers within easy reach.',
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
      setNudgeStatus('Browser notifications unavailable — evening plan is always shown on Today.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('SaansSaathi Evening-Before Nudge', {
        body: `Tomorrow's peak PM2.5 in ${profile.cityLabel}: ${data?.plan.peakOutdoorPm25 ?? 260} µg/m³.`,
      });
      setNudgeStatus('Evening-before severe smog alert enabled!');
    } else {
      setNudgeStatus(
        'Notification permission declined — check Today each evening for tomorrow’s plan.',
      );
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Giant 1-Tap Emergency Call & Calm Header */}
        <header className="space-y-4 rounded-3xl border-2 border-red-500 bg-red-50 p-5 text-red-950 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
                <AlertOctagon className="h-7 w-7 text-red-700" aria-hidden="true" />
                <span>{dict.emergencyHeading}</span>
              </h1>
              <p className="mt-1 text-base text-red-900">
                Calm, simple steps for severe smog days in <strong>{profile.cityLabel}</strong>{' '}
                (today’s peak: <strong>{data?.plan.peakOutdoorPm25 ?? '—'} µg/m³</strong>).
              </p>
            </div>
            <button
              type="button"
              onClick={enableEveningNudge}
              className="tap-target inline-flex items-center gap-2 rounded-2xl border-2 border-red-800 bg-white px-4 py-2.5 text-sm font-bold text-red-900 hover:bg-red-100"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Evening Alert</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href="tel:108"
              className="tap-target flex items-center justify-center gap-2 rounded-2xl bg-red-800 px-5 py-3.5 text-base font-extrabold text-white shadow-sm hover:bg-red-900"
            >
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              <span>Call 108 — Ambulance (India)</span>
            </a>
            <a
              href="tel:112"
              className="tap-target flex items-center justify-center gap-2 rounded-2xl border-2 border-red-800 bg-white px-5 py-3.5 text-base font-extrabold text-red-900 hover:bg-red-100"
            >
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              <span>Call 112 — National Emergency</span>
            </a>
          </div>

          {nudgeStatus && (
            <p role="status" className="text-sm font-semibold text-red-900">
              {nudgeStatus}
            </p>
          )}
        </header>

        {/* Symptom Checker RIGHT below emergency numbers so elders don't scroll far */}
        <SymptomRedFlagChecker />

        <section
          aria-label="Severe Smog Checklist"
          className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
        >
          <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-ink">
            <CheckSquare className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>6 Easy Steps to Protect Your Home</span>
          </h2>
          <ul className="space-y-3">
            {CHECKLIST_ITEMS.map((item, idx) => (
              <li key={idx}>
                <label className="tap-target flex cursor-pointer items-start gap-3.5 rounded-2xl border border-border bg-canvas p-4 text-base">
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={() => toggleItem(idx)}
                    className="mt-1 h-5 w-5 shrink-0 accent-accent"
                  />
                  <span
                    className={checked[idx] ? 'line-through text-muted' : 'font-medium text-ink'}
                  >
                    {item}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex items-start gap-2 rounded-xl border border-border bg-surface p-4 text-xs text-muted">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <p>
            Safety notice: SaansSaathi helps reduce smog exposure — it does not diagnose illness.
            For chest pain, severe wheezing, or blue lips, call 108 or 112 immediately.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
