'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, ShieldAlert, Sparkles } from 'lucide-react';
import type {
  CopilotResponse,
  FamilyProfile,
  Language,
  RoomProfile,
  SchoolDecision,
} from '@saanssaathi/schemas';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { PERSONA_PRESETS } from '@/lib/profile-store';
import { ImpactReceiptCard } from './ImpactReceiptCard';

const DECISION_STYLE = {
  GO: {
    badge: 'GO',
    classes: 'border-emerald-400 bg-emerald-50 text-emerald-950',
    Icon: CheckCircle2,
  },
  MODIFY: {
    badge: 'MODIFY',
    classes: 'border-amber-400 bg-amber-50 text-amber-950',
    Icon: AlertTriangle,
  },
  NO_GO: {
    badge: 'NO-GO',
    classes: 'border-red-400 bg-red-50 text-red-950',
    Icon: ShieldAlert,
  },
} as const;

export function SchoolDecisionPanel({
  decision,
  profile = PERSONA_PRESETS[0]!.profile,
  room = PERSONA_PRESETS[0]!.room,
}: {
  decision: SchoolDecision;
  profile?: FamilyProfile;
  room?: RoomProfile;
}) {
  const [copiedLang, setCopiedLang] = useState<string | null>(null);
  const [aiLang, setAiLang] = useState<Language>('pa');
  const [aiDraft, setAiDraft] = useState<string | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const meta = DECISION_STYLE[decision.status];
  const StatusIcon = meta.Icon;

  function copyNotice(lang: string, text: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedLang(lang);
    setTimeout(() => setCopiedLang(null), 2000);
  }

  async function generateMultilingualNotice() {
    setAiLoading(true);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: `Write a short, reassuring parent WhatsApp circular for our school's ${decision.status} outdoor sports decision today (school hours peak PM2.5 is ${decision.peakSchoolHoursPm25} µg/m³, mean ${decision.meanSchoolHoursPm25} µg/m³). Keep it clear for parents.`,
          language: aiLang,
          profile,
          room,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as CopilotResponse;
        setAiDraft(data.summary);
        setAiModel(data.usedFallback ? 'Physics Engine Fallback' : (data.modelUsed ?? 'Gemini'));
      }
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className={`rounded-2xl border-2 p-5 ${meta.classes}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <StatusIcon className="h-8 w-8 shrink-0" aria-hidden="true" />
            <div>
              <span className="inline-block rounded-md bg-white/80 px-2.5 py-0.5 text-xs font-extrabold tracking-wider">
                {meta.badge}
              </span>
              <h2 className="mt-1 text-xl font-bold">{decision.headline}</h2>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="text-lg font-bold">{decision.peakSchoolHoursPm25} µg/m³ peak</div>
            <div>School hours (08:00–14:00) mean: {decision.meanSchoolHoursPm25} µg/m³</div>
          </div>
        </div>

        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm">
          {decision.guidance.map((g, i) => (
            <li key={i}>{g}</li>
          ))}
        </ul>
      </section>

      <ImpactReceiptCard receipt={decision.receipt} defaultOpen={true} />

      <div className="grid gap-4 md:grid-cols-2">
        <article className="space-y-2 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-ink">Auto-Generated Parent Notice (English)</h3>
            <button
              type="button"
              onClick={() => copyNotice('en', decision.parentNoticeEn)}
              className="tap-target inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copiedLang === 'en' ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
          <p className="rounded-xl bg-canvas p-3.5 text-sm text-ink">{decision.parentNoticeEn}</p>
        </article>

        <article className="space-y-2 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-ink">अभिभावक सूचना (हिन्दी)</h3>
            <button
              type="button"
              onClick={() => copyNotice('hi', decision.parentNoticeHi)}
              className="tap-target inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copiedLang === 'hi' ? 'कॉपी हुआ!' : 'कॉपी करें'}</span>
            </button>
          </div>
          <p className="rounded-xl bg-canvas p-3.5 text-sm text-ink">{decision.parentNoticeHi}</p>
        </article>
      </div>

      {/* Gemini 6-Language WhatsApp Parent Circular Generator */}
      <article className="space-y-3 rounded-2xl border-2 border-emerald-200 bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-accent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gemini Verified Circular Generator</span>
            </span>
            <h3 className="text-base font-bold text-ink">
              Draft Parent WhatsApp Notice in Any Indian Language
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="school-ai-lang" className="sr-only">
              Select circular language
            </label>
            <select
              id="school-ai-lang"
              value={aiLang}
              onChange={(e) => setAiLang(e.target.value as Language)}
              className="tap-target rounded-xl border border-border bg-canvas px-3 text-sm font-semibold text-ink"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.label})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void generateMultilingualNotice()}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-white hover:bg-[#0A4E45]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{aiLoading ? 'Drafting…' : 'Generate Notice'}</span>
            </button>
          </div>
        </div>

        {aiDraft && (
          <div className="space-y-2 rounded-xl border border-border bg-canvas p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-accent">Verified via {aiModel}</span>
              <button
                type="button"
                onClick={() => copyNotice('ai', aiDraft)}
                className="tap-target inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1 font-semibold text-ink"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copiedLang === 'ai' ? 'Copied!' : 'Copy for WhatsApp'}</span>
              </button>
            </div>
            <p className="text-sm text-ink">{aiDraft}</p>
          </div>
        )}
      </article>
    </div>
  );
}
