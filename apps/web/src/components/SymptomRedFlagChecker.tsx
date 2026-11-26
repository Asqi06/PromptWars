'use client';

import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, Stethoscope } from 'lucide-react';
import type { EmergencyAlert } from '@saanssaathi/schemas';
import { detectMedicalRedFlag } from '@saanssaathi/orchestrator/safety';
import { useAppContext } from './AccessibilityProvider';

export function SymptomRedFlagChecker() {
  const { language } = useAppContext();
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [alert, setAlert] = useState<EmergencyAlert | null>(null);

  function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    const res = detectMedicalRedFlag(text, language);
    setChecked(true);
    setAlert(res.isRedFlag && res.alert ? res.alert : null);
  }

  return (
    <section
      aria-labelledby="red-flag-heading"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5"
    >
      <div>
        <h2 id="red-flag-heading" className="flex items-center gap-2 text-lg font-bold text-ink">
          <Stethoscope className="h-5 w-5 text-red-700" aria-hidden="true" />
          <span>Rule-Based Symptom Safety Check (No LLM, No Diagnosis)</span>
        </h2>
        <p className="mt-1 text-xs text-muted">
          Hard-coded safety rules check English, Hindi, Hinglish, and regional warning signs
          instantly offline. We never diagnose conditions.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-3">
        <label htmlFor="symptom-input" className="block text-sm font-semibold text-ink">
          Describe symptoms (e.g. &ldquo;seene mein dard&rdquo;, &ldquo;shortness of breath&rdquo;)
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="symptom-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type symptoms in English, Hindi, or Hinglish..."
            className="tap-target flex-1 rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink"
          />
          <button
            type="submit"
            className="tap-target rounded-xl bg-red-800 px-4 text-sm font-semibold text-white hover:bg-red-900"
          >
            Check Safety
          </button>
        </div>
      </form>

      {alert ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border-2 border-red-500 bg-red-50 p-4 text-red-950"
        >
          <div className="flex items-start gap-2 font-bold">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <span>{alert.headline}</span>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {alert.immediateSteps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            {alert.emergencyContacts.map((c, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-800 px-3 py-1.5 text-xs font-bold text-white"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                {c}
              </span>
            ))}
          </div>
          <p className="text-xs text-red-900">{alert.disclaimer}</p>
        </div>
      ) : checked ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950"
        >
          No red-flag emergency keywords matched. If anyone feels unwell, dizzy, or breathless,
          always consult a qualified doctor immediately — SaansSaathi does not provide medical
          diagnoses.
        </div>
      ) : null}
    </section>
  );
}
