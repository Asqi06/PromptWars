'use client';

import React, { useState } from 'react';
import { Copy, Lock, Share2, ShieldCheck, Users } from 'lucide-react';
import type { CircleStats } from '@saanssaathi/schemas';

export function CircleCard({
  circle,
  onContribute,
}: {
  circle: CircleStats;
  onContribute?: (circleId: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  function copyInvite() {
    if (!circle.inviteCode || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(
      `Join "${circle.name}" on SaansSaathi with invite code: ${circle.inviteCode}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function copyRwaReport() {
    if (!circle.aggregates || typeof navigator === 'undefined' || !navigator.clipboard) return;
    const text = [
      `*${circle.name} — SaansSaathi Community Clean-Air Bulletin*`,
      `Participating Families: ${circle.memberCount} (100% anonymous, k-anonymity protected)`,
      `Combined PM2.5 Avoided: ${circle.aggregates.totalPm25GramsAvoided} g`,
      `Combined CO2e Avoided: ${(circle.aggregates.totalCo2eGramsAvoided / 1000).toFixed(1)} kg`,
      `Avg Children's Lung Dose Saved: ${circle.aggregates.childrenDoseSavedPercentAvg}%`,
      circle.inviteCode ? `Join our circle with code: ${circle.inviteCode}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard.writeText(text);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2200);
  }

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
            {circle.type} · {circle.geohash5}
          </span>
          <h3 className="mt-1 text-lg font-bold text-ink">{circle.name}</h3>
        </div>

        {circle.inviteCode && (
          <button
            type="button"
            onClick={copyInvite}
            className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-1.5 font-mono text-xs font-semibold text-ink hover:border-accent"
          >
            <Copy className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{copied ? 'Copied!' : circle.inviteCode}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted">
        <Users className="h-4 w-4 text-accent" aria-hidden="true" />
        <span>
          <strong className="text-ink">{circle.memberCount}</strong> anonymous families joined (no
          individual tracking or shaming)
        </span>
      </div>

      {circle.suppressed || !circle.aggregates ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <span>
              {circle.memberCount} / {circle.minRequired} families joined — aggregates locked for
              k-anonymity privacy
            </span>
          </div>
          <p className="mt-1 text-amber-900">
            Combined impact unlocks automatically once at least {circle.minRequired} families join,
            so no single household’s habits can ever be inferred.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-3">
            <div className="text-[11px] font-medium text-emerald-900">Combined PM2.5 Avoided</div>
            <div className="mt-1 text-lg font-bold text-emerald-950">
              {circle.aggregates.totalPm25GramsAvoided} g PM2.5
            </div>
          </div>
          <div className="rounded-xl border border-border bg-canvas p-3">
            <div className="text-[11px] font-medium text-muted">Combined CO₂e Avoided</div>
            <div className="mt-1 text-lg font-bold text-ink">
              {(circle.aggregates.totalCo2eGramsAvoided / 1000).toFixed(1)} kg CO₂e
            </div>
          </div>
          <div className="rounded-xl border border-border bg-canvas p-3">
            <div className="text-[11px] font-medium text-muted">Avg Children’s Dose Saved</div>
            <div className="mt-1 text-lg font-bold text-accent">
              {circle.aggregates.childrenDoseSavedPercentAvg}%
            </div>
          </div>
        </div>
      )}

      {onContribute && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Opt-in anonymous ID only
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {!circle.suppressed && circle.aggregates && (
              <button
                type="button"
                onClick={copyRwaReport}
                className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
              >
                <Share2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>{copiedReport ? 'WhatsApp Copied!' : 'WhatsApp Bulletin'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onContribute(circle.circleId)}
              className="tap-target rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A4E45]"
            >
              Log My Anonymous Impact
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
