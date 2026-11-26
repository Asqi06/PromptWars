'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react';
import type { ImpactReceipt } from '@saanssaathi/schemas';

export interface ImpactReceiptCardProps {
  receipt: ImpactReceipt;
  defaultOpen?: boolean;
}

export function ImpactReceiptCard({ receipt, defaultOpen = false }: ImpactReceiptCardProps) {
  const [open, setOpen] = useState(defaultOpen);

  const confidenceBadge =
    receipt.confidence === 'High'
      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
      : receipt.confidence === 'Medium'
        ? 'bg-amber-50 text-amber-950 border-amber-300'
        : 'bg-slate-100 text-slate-900 border-slate-300';

  return (
    <div className="rounded-xl border border-border bg-[#F7F5EF] text-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="tap-target flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left font-medium text-ink transition hover:bg-[#EFECE3]"
      >
        <span className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Impact Receipt</strong> · {receipt.impactHeadline}
          </span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="space-y-3 border-t border-border px-4 py-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-muted">What changed: </span>
              <span className="text-ink">{receipt.whatChanged}</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${confidenceBadge}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Confidence: {receipt.confidence}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="text-xs text-muted">Honest uncertainty range (p10 – p90)</div>
              <div className="mt-0.5 text-base font-bold text-accent">
                {Math.round(receipt.deltaPercent.p10)}% – {Math.round(receipt.deltaPercent.p90)}%
                <span className="ml-1.5 text-xs font-normal text-muted">
                  (median {Math.round(receipt.deltaPercent.p50)}%)
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="text-xs text-muted">Modelled PM2.5 dose saved (p10 – p90)</div>
              <div className="mt-0.5 text-base font-bold text-ink">
                {receipt.deltaDoseUg.p10} – {receipt.deltaDoseUg.p90} µg
                <span className="ml-1.5 text-xs font-normal text-muted">
                  (median {receipt.deltaDoseUg.p50} µg)
                </span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
              Assumptions & Physics Parameters
            </h4>
            <ul className="list-disc space-y-1 pl-5 text-ink">
              {receipt.assumptions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Sources:</span>
            {receipt.sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent underline-offset-2 hover:underline"
              >
                {src.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>

          <p className="rounded-lg border border-border bg-surface/80 px-3 py-2 text-xs text-muted">
            {receipt.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
