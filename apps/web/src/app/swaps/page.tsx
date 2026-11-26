'use client';

import React, { useMemo, useState } from 'react';
import { Leaf } from 'lucide-react';
import { evaluateSwaps } from '@saanssaathi/engine';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { TwoLedgerSwapCard } from '@/components/TwoLedgerSwapCard';
import { usePlanData } from '@/lib/use-plan-data';

const CATEGORIES = ['all', 'transport', 'cooking', 'heating', 'waste'] as const;

export default function SwapsPage() {
  const { profile, room, language } = useAppContext();
  const { data } = usePlanData(profile, room);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [adoptedIds, setAdoptedIds] = useState<string[]>(['lpg_to_induction', 'stop_leaf_burning']);

  const swaps = useMemo(() => {
    if (!data) return [];
    return evaluateSwaps(profile, data.forecast, room);
  }, [data, profile, room]);

  const filtered = category === 'all' ? swaps : swaps.filter((s) => s.category === category);

  const totals = useMemo(() => {
    const picked = swaps.filter((s) => adoptedIds.includes(s.id));
    return picked.reduce(
      (acc, s) => ({
        pm25: acc.pm25 + s.cityLedger.pm25GramsAvoidedPerDay,
        nox: acc.nox + s.cityLedger.noxGramsAvoidedPerDay,
        co2e: acc.co2e + s.cityLedger.co2eGramsAvoidedPerDay,
      }),
      { pm25: 0, nox: 0, co2e: 0 },
    );
  }, [swaps, adoptedIds]);

  function toggleAdopt(id: string) {
    setAdoptedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
                <Leaf className="h-6 w-6 text-accent" aria-hidden="true" />
                <span>Swap Engine — Two Honest Ledgers</span>
              </h1>
              <p className="mt-1 text-sm text-muted">
                Every sustainable swap separates <strong>Mera Dose</strong> (your personal lung
                exposure) from <strong>Shehar ka Kharcha</strong> (city emissions avoided). When a
                swap helps the city much more than your own indoor dose, we tell you honestly.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
              <div className="font-semibold">Your Committed Swaps ({adoptedIds.length}) — City Ledger/Day</div>
              <div className="mt-1 text-base font-bold">
                {totals.pm25.toFixed(1)} g PM2.5 · {totals.nox.toFixed(1)} g NOx ·{' '}
                {(totals.co2e / 1000).toFixed(2)} kg CO₂e
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Swap categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`tap-target rounded-xl border px-3.5 py-2 text-xs font-semibold capitalize ${
                  category === cat
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-canvas text-ink hover:border-accent'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        <div className="space-y-4">
          {filtered.map((swap) => (
            <TwoLedgerSwapCard
              key={swap.id}
              swap={swap}
              language={language}
              adopted={adoptedIds.includes(swap.id)}
              onToggleAdopt={toggleAdopt}
            />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
