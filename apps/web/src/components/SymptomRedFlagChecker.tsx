'use client';

import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, Stethoscope } from 'lucide-react';
import type { EmergencyAlert } from '@saanssaathi/schemas';
import { detectMedicalRedFlag } from '@saanssaathi/orchestrator/safety';
import { useAppContext } from './AccessibilityProvider';

const QUICK_SYMPTOMS = [
  { label: 'Chest pain / सीने में दर्द', value: 'chest pain seene mein dard' },
  { label: 'Hard to breathe / सांस फूलना', value: 'shortness of breath saans phool rahi hai' },
  { label: 'Fainting / बेहोशी', value: 'fainting बेहोश' },
  { label: 'Blue lips / होंठ नीले', value: 'blue lips होंठ नीले' },
];

export function SymptomRedFlagChecker() {
  const { language } = useAppContext();
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [alert, setAlert] = useState<EmergencyAlert | null>(null);

  function runCheck(input: string) {
    const res = detectMedicalRedFlag(input, language);
    setChecked(true);
    setAlert(res.isRedFlag && res.alert ? res.alert : null);
  }

  function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    runCheck(text);
  }

  return (
    <section
      aria-labelledby="red-flag-heading"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm"
    >
      <div>
        <h2 id="red-flag-heading" className="flex items-center gap-2 text-xl font-bold text-ink">
          <Stethoscope className="h-5 w-5 text-red-700" aria-hidden="true" />
          <span>Not Feeling Well? Tap a Symptom Below</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          Works offline instantly. Tap any button below or type how you feel — we do not diagnose,
          we immediately alert you when emergency care is needed.
        </p>
      </div>

      {/* 1-Tap Elder-Friendly Symptom Buttons (no typing needed!) */}
      <div className="grid gap-2 sm:grid-cols-2">
        {QUICK_SYMPTOMS.map((sym) => (
          <button
            key={sym.label}
            type="button"
            onClick={() => {
              setText(sym.label);
              runCheck(sym.value);
            }}
            className="tap-target rounded-xl border-2 border-red-200 bg-red-50/50 px-4 py-3 text-left text-sm font-bold text-red-950 transition hover:border-red-500 hover:bg-red-100"
          >
            {sym.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleCheck} className="space-y-2 pt-1">
        <label htmlFor="symptom-input" className="block text-sm font-semibold text-ink">
          Or describe symptoms in your own words
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="symptom-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. seene mein dard, shortness of breath..."
            className="tap-target flex-1 rounded-xl border border-border bg-canvas px-4 text-base text-ink"
          />
          <button
            type="submit"
            className="tap-target rounded-xl bg-red-800 px-5 text-sm font-bold text-white hover:bg-red-900"
          >
            Check Safety
          </button>
        </div>
      </form>

      {alert ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border-2 border-red-600 bg-red-50 p-5 text-red-950"
        >
          <div className="flex items-start gap-2 text-base font-extrabold">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
            <span>{alert.headline}</span>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm font-medium">
            {alert.immediateSteps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            {alert.emergencyContacts.map((c, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-800 px-4 py-2 text-sm font-bold text-white"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                {c}
              </span>
            ))}
          </div>
          <p className="text-xs text-red-900">{alert.disclaimer}</p>
        </div>
      ) : checked ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          No red-flag emergency keywords matched. If anyone feels unwell, dizzy, or breathless,
          please consult a doctor right away — SaansSaathi does not provide medical diagnoses.
        </div>
      ) : null}
    </section>
  );
}
