'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { GraduationCap, KeyRound, PlusCircle, Users } from 'lucide-react';
import type { CircleStats, SchoolDecision } from '@saanssaathi/schemas';
import { buildSmogDayPlan, evaluateSwaps } from '@saanssaathi/engine';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { CircleCard } from '@/components/CircleCard';
import { SchoolDecisionPanel } from '@/components/SchoolDecisionPanel';
import { getAnonymousMemberId } from '@/lib/profile-store';
import { useForecastData } from '@/lib/use-plan-data';

export default function CirclesPage() {
  const { profile, room, adoptedSwapIds } = useAppContext();
  const { forecast } = useForecastData(profile.geohash5);
  const [section, setSection] = useState<'mohalla' | 'school'>('mohalla');
  const [circles, setCircles] = useState<CircleStats[]>([]);
  const [schoolDecision, setSchoolDecision] = useState<SchoolDecision | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'society' | 'school' | 'mohalla'>('society');
  const [inviteInput, setInviteInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Compute REAL daily impact from user's adopted swaps + physics engine (zero hardcoded values!)
  const realFamilyContribution = useMemo(() => {
    if (!forecast) {
      return { pm25: 0, nox: 0, co2e: 0, doseSavedPct: 0 };
    }
    const allSwaps = evaluateSwaps(profile, forecast, room);
    const chosen = allSwaps.filter((s) => adoptedSwapIds.includes(s.id));
    const totals = chosen.reduce(
      (acc, s) => ({
        pm25: acc.pm25 + s.cityLedger.pm25GramsAvoidedPerDay,
        nox: acc.nox + s.cityLedger.noxGramsAvoidedPerDay,
        co2e: acc.co2e + s.cityLedger.co2eGramsAvoidedPerDay,
      }),
      { pm25: 0, nox: 0, co2e: 0 },
    );
    const plan = buildSmogDayPlan(profile, forecast, room);
    const topRecPct = Math.round(plan.recommendations[0]?.receipt.deltaPercent.p50 ?? 0);
    return {
      pm25: Number(totals.pm25.toFixed(1)),
      nox: Number(totals.nox.toFixed(1)),
      co2e: Math.round(totals.co2e),
      doseSavedPct: Math.min(100, Math.max(0, topRecPct)),
    };
  }, [forecast, profile, room, adoptedSwapIds]);

  async function refresh() {
    const res = await fetch('/api/circles');
    if (res.ok) {
      const data = (await res.json()) as { circles?: CircleStats[] };
      setCircles(data.circles ?? []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/circles')
      .then((res) => (res.ok ? (res.json() as Promise<{ circles?: CircleStats[] }>) : null))
      .then((data) => {
        if (active && data?.circles) setCircles(data.circles);
      })
      .catch((err: unknown) => {
        if (active) console.warn('Circles fetch unavailable:', String(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/school', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ geohash5: profile.geohash5 }),
    })
      .then(async (r) => {
        if (!r.ok) return null;
        return (await r.json()) as SchoolDecision;
      })
      .then((d) => {
        if (active && d) setSchoolDecision(d);
      })
      .catch((err: unknown) => {
        if (active) console.warn('School decision fetch unavailable:', String(err));
      });
    return () => {
      active = false;
    };
  }, [profile.geohash5]);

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
      setStatusMsg('Mohalla Circle created! Stats unlock safely once 5 families join.');
      await refresh();
    }
  }

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const code = inviteInput.trim().toUpperCase();
    if (code.length < 4) return;
    const res = await fetch(`/api/circles?inviteCode=${encodeURIComponent(code)}`);
    if (!res.ok) {
      setStatusMsg(`No Mohalla Circle found for invite code "${code}".`);
      return;
    }
    const payload = (await res.json()) as { circle?: CircleStats };
    if (payload.circle) {
      await handleContribute(payload.circle.circleId);
      setInviteInput('');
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
          pm25GramsAvoided: realFamilyContribution.pm25,
          noxGramsAvoided: realFamilyContribution.nox,
          co2eGramsAvoided: realFamilyContribution.co2e,
          childrenDoseSavedPercent: realFamilyContribution.doseSavedPct,
          updatedAt: new Date().toISOString(),
        },
      }),
    });
    if (res.ok) {
      setStatusMsg(
        `Logged your calculated daily impact (${realFamilyContribution.pm25} g PM2.5, ${(realFamilyContribution.co2e / 1000).toFixed(2)} kg CO₂e, ${realFamilyContribution.doseSavedPct}% child dose saved) anonymously.`,
      );
      await refresh();
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
              <Users className="h-6 w-6 text-accent" aria-hidden="true" />
              <span>Mohalla &amp; School Community</span>
            </h1>
            <p className="mt-1 text-base text-muted">
              Track your society’s combined clean-air impact privately (k &ge; 5 families) or check
              whether school outdoor sports should happen today.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Community sections">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'mohalla'}
              onClick={() => setSection('mohalla')}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${
                section === 'mohalla'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>My Mohalla / RWA</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'school'}
              onClick={() => setSection('school')}
              className={`tap-target flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${
                section === 'school'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
              <span>School Sports Check</span>
            </button>
          </div>
        </header>

        {section === 'mohalla' ? (
          <>
            <div className="grid gap-4 lg:grid-cols-12">
              <form
                onSubmit={handleCreate}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-5 lg:col-span-7"
              >
                <div className="min-w-[200px] flex-1">
                  <label htmlFor="circle-name" className="block text-sm font-bold text-ink">
                    Start a Society, School, or Mohalla Group
                  </label>
                  <input
                    id="circle-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Vasant Kunj Sector C RWA"
                    className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-4 text-base text-ink"
                  />
                </div>

                <div>
                  <label htmlFor="circle-type" className="block text-sm font-bold text-ink">
                    Type
                  </label>
                  <select
                    id="circle-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as 'society' | 'school' | 'mohalla')}
                    className="tap-target mt-1 rounded-xl border border-border bg-canvas px-3 text-base text-ink"
                  >
                    <option value="society">RWA / Society</option>
                    <option value="school">School</option>
                    <option value="mohalla">Mohalla</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-bold text-white hover:bg-[#0A4E45]"
                >
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                  <span>Create</span>
                </button>
              </form>

              <form
                onSubmit={handleJoinByCode}
                className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-surface p-5 lg:col-span-5"
              >
                <div className="min-w-[160px] flex-1">
                  <label htmlFor="invite-code" className="block text-sm font-bold text-ink">
                    Join by Invite Code
                  </label>
                  <input
                    id="invite-code"
                    type="text"
                    value={inviteInput}
                    onChange={(e) => setInviteInput(e.target.value)}
                    placeholder="e.g. SSMVPH1"
                    className="tap-target mt-1 w-full rounded-xl border border-border bg-canvas px-4 font-mono text-base uppercase text-ink"
                  />
                </div>
                <button
                  type="submit"
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-bold text-white hover:opacity-90"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Join &amp; Log</span>
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-2.5 text-xs font-semibold text-emerald-950">
              Your live daily contribution from {adoptedSwapIds.length} committed habit swap(s):{' '}
              <strong>
                {realFamilyContribution.pm25} g PM2.5 ·{' '}
                {(realFamilyContribution.co2e / 1000).toFixed(2)} kg CO₂e ·{' '}
                {realFamilyContribution.doseSavedPct}% child dose saved
              </strong>
            </div>

            {statusMsg && (
              <div
                role="status"
                className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950"
              >
                {statusMsg}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {circles.map((c) => (
                <CircleCard key={c.circleId} circle={c} onContribute={handleContribute} />
              ))}
            </div>
          </>
        ) : schoolDecision ? (
          <SchoolDecisionPanel decision={schoolDecision} profile={profile} room={room} />
        ) : (
          <div className="h-56 animate-pulse rounded-2xl border border-border bg-surface" />
        )}
      </div>
    </AppShell>
  );
}
