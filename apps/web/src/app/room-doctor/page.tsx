'use client';

import React, { useMemo, useState } from 'react';
import { Home, Leaf } from 'lucide-react';
import { evaluateSwaps } from '@saanssaathi/engine';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { RoomDoctorWorkbench } from '@/components/RoomDoctorWorkbench';
import { TwoLedgerSwapCard } from '@/components/TwoLedgerSwapCard';
import { useForecastData } from '@/lib/use-plan-data';

const CATEGORIES = ['all', 'transport', 'cooking', 'heating', 'waste'] as const;

export default function RoomDoctorPage() {
  const { profile, room, language } = useAppContext();
  const { forecast } = useForecastData(profile.geohash5);
  const [section, setSection] = useState<'room' | 'swaps'>('room');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [adoptedIds, setAdoptedIds] = useState<string[]>(['lpg_to_induction', 'stop_leaf_burning']);

  const swaps = useMemo(() => {
    if (!forecast) return [];
    return evaluateSwaps(profile, forecast, room);
  }, [forecast, profile, room]);

  const filteredSwaps =
    category === 'all' ? swaps : swaps.filter((s) => s.category === category);

  function toggleAdopt(id: string) {
    setAdoptedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
              <Home className="h-6 w-6 text-accent" aria-hidden="true" />
              <span>Home Air &amp; Better Daily Habits (Room Doctor)</span>
            </h1>
            <p className="mt-1 text-base text-muted">
              Make your home air cleaner and pick easy daily habits that help your lungs and your
              city.
            </p>
          </div>

          {/* 2 Big Friendly Segmented Switch Buttons */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Home and Habits sections">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'room'}
              onClick={() => setSection('room')}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${
                section === 'room'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Home className="h-5 w-5" aria-hidden="true" />
              <span>My Room &amp; Purifier</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'swaps'}
              onClick={() => setSection('swaps')}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${
                section === 'swaps'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Leaf className="h-5 w-5" aria-hidden="true" />
              <span>Better Daily Habits</span>
            </button>
          </div>
        </header>

        {!forecast ? (
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        ) : section === 'room' ? (
          <RoomDoctorWorkbench forecast={forecast} />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Habit category filter">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`tap-target rounded-xl border px-4 py-2 text-sm font-bold capitalize ${
                    category === cat
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface text-ink hover:border-accent'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            {filteredSwaps.map((swap) => (
              <TwoLedgerSwapCard
                key={swap.id}
                swap={swap}
                language={language}
                adopted={adoptedIds.includes(swap.id)}
                onToggleAdopt={toggleAdopt}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
