'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import type { SchoolDecision } from '@saanssaathi/schemas';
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

export function SchoolDecisionPanel({ decision }: { decision: SchoolDecision }) {
  const [copiedLang, setCopiedLang] = useState<'en' | 'hi' | null>(null);
  const meta = DECISION_STYLE[decision.status];
  const StatusIcon = meta.Icon;

  function copyNotice(lang: 'en' | 'hi', text: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedLang(lang);
    setTimeout(() => setCopiedLang(null), 2000);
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
    </div>
  );
}
