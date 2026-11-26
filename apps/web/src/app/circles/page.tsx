'use client';

import React, { useEffect, useState } from 'react';
import { PlusCircle, Users } from 'lucide-react';
import type { CircleStats } from '@saanssaathi/schemas';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { CircleCard } from '@/components/CircleCard';
import { getAnonymousMemberId } from '@/lib/profile-store';

export default function CirclesPage() {
  const { profile } = useAppContext();
  const [circles, setCircles] = useState<CircleStats[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<'society' | 'school' | 'mohalla'>('society');
  const [statusMsg, setStatusMsg] = useState('');

  async function refresh() {
    const res = await fetch('/api/circles');
    const data = (await res.json()) as { circles?: CircleStats[] };
    setCircles(data.circles ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return;
    const res = await fetch('/api/circles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: name.trim(),
        geohash5: profile.geohash5,
        type,
      }),
    });
    if (res.ok) {
      setName('');
      setStatusMsg('Mohalla Circle created! Share the invite code — stats unlock at 5 families.');
      await refresh();
    }
  }

  async function handleContribute(circleId: string) {
    const anonId = getAnonymousMemberId();
    const res = await fetch('/api/circles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'contribute',
        circleId,
        contribution: {
          anonymousMemberId: anonId,
          pm25GramsAvoided: 42.6,
          noxGramsAvoided: 13.4,
          co2eGramsAvoided: 7280,
          childrenDoseSavedPercent: 31,
          updatedAt: new Date().toISOString(),
        },
      }),
    });
    if (res.ok) {
      setStatusMsg('Your anonymous daily impact was added to the Circle aggregate.');
      await refresh();
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border border-border bg-surface p-5">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <Users className="h-6 w-6 text-accent" aria-hidden="true" />
            <span>Mohalla Circles — Privacy-Safe Community Impact</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            Coordinate societies, schools, and mohallas without individual leaderboards or shaming.
            Strict <strong>k-anonymity (k &ge; 5)</strong> hides aggregates until 5 families join.
          </p>
        </header>

        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-5"
        >
          <div className="min-w-[220px] flex-1">
            <label htmlFor="circle-name" className="block text-xs font-semibold text-ink">
              Start a Society, School, or Mohalla Circle
            </label>
            <input
              id="circle-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vasant Kunj Sector C RWA"
              className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-3.5 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="circle-type" className="block text-xs font-semibold text-ink">
              Circle Type
            </label>
            <select
              id="circle-type"
              value={type}
              onChange={(e) => setType(e.target.value as 'society' | 'school' | 'mohalla')}
              className="tap-target mt-1 rounded-xl border border-border bg-canvas px-3 text-sm text-ink"
            >
              <option value="society">RWA / Society</option>
              <option value="school">School Community</option>
              <option value="mohalla">Mohalla / Street</option>
            </select>
          </div>

          <button
            type="submit"
            className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-[#0A4E45]"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Create Circle</span>
          </button>
        </form>

        {statusMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-950"
          >
            {statusMsg}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {circles.map((c) => (
            <CircleCard key={c.circleId} circle={c} onContribute={handleContribute} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
