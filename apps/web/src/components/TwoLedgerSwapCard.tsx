'use client';

import React from 'react';
import { Building2, Check, HeartPulse, Scale } from 'lucide-react';
import type { Language, SwapOption } from '@saanssaathi/schemas';
import { ImpactReceiptCard } from './ImpactReceiptCard';

export function TwoLedgerSwapCard({
  swap,
  language,
  adopted = false,
  onToggleAdopt,
}: {
  swap: SwapOption;
  language: Language;
  adopted?: boolean;
  onToggleAdopt?: (id: string) => void;
}) {
  const title = language === 'hi' ? swap.titleHi : swap.title;
  const honesty = language === 'hi' ? swap.honestyNoteHi : swap.honestyNote;

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
            {swap.category}
          </span>
          <h3 className="mt-1.5 text-base font-bold text-ink">{title}</h3>
        </div>
        {onToggleAdopt && (
          <button
            type="button"
            onClick={() => onToggleAdopt(swap.id)}
            aria-pressed={adopted}
            className={`tap-target inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              adopted
                ? 'border-accent bg-accent text-white'
                : 'border-border bg-canvas text-ink hover:border-accent'
            }`}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{adopted ? 'Committed' : 'Add to My Plan'}</span>
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-canvas p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            <span>Ledger 1: Mera Dose (Your Lungs)</span>
          </div>
          <div className="mt-1.5 text-lg font-bold text-ink">
            {swap.personalLedger.meaningfulPersonalBenefit
              ? `~${Math.round(swap.personalLedger.doseDeltaPercent.p50)}% lower`
              : 'Minimal personal dose change'}
          </div>
          <p className="text-xs text-muted">
            Range: {Math.round(swap.personalLedger.doseDeltaPercent.p10)}–
            {Math.round(swap.personalLedger.doseDeltaPercent.p90)}% (
            {swap.personalLedger.doseDeltaUg.p10}–{swap.personalLedger.doseDeltaUg.p90} µg/day)
          </p>
        </div>

        <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>Ledger 2: Shehar ka Kharcha (City Avoided/Day)</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold text-emerald-950">
            <span>{swap.cityLedger.pm25GramsAvoidedPerDay} g PM2.5</span>
            <span>{swap.cityLedger.noxGramsAvoidedPerDay} g NOx</span>
            <span>
              {swap.cityLedger.co2eGramsAvoidedPerDay >= 1000
                ? `${(swap.cityLedger.co2eGramsAvoidedPerDay / 1000).toFixed(2)} kg CO₂e`
                : `${swap.cityLedger.co2eGramsAvoidedPerDay} g CO₂e`}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-emerald-900">
            Source-cited factor from config/emission-factors.json
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <p>
          <strong>Honesty Check:</strong> {honesty}
        </p>
      </div>

      <ImpactReceiptCard receipt={swap.receipt} />
    </article>
  );
}
