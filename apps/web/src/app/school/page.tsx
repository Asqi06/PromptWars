'use client';

import React, { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import type { SchoolDecision } from '@saanssaathi/schemas';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { SchoolDecisionPanel } from '@/components/SchoolDecisionPanel';

export default function SchoolPage() {
  const { profile } = useAppContext();
  const [decision, setDecision] = useState<SchoolDecision | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/school', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ geohash5: profile.geohash5 }),
    })
      .then((r) => r.json() as Promise<SchoolDecision>)
      .then((d) => {
        if (active) setDecision(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile.geohash5]);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border border-border bg-surface p-5">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <GraduationCap className="h-6 w-6 text-accent" aria-hidden="true" />
            <span>School Air Mode — Principal Decision Dashboard</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            Clear <strong>GO / MODIFY / NO-GO</strong> decision for outdoor sports, PT, and morning
            assembly in <strong>{profile.cityLabel}</strong> ({profile.geohash5}), with ready-to-send
            English &amp; Hindi parent circulars.
          </p>
        </header>

        {decision ? (
          <SchoolDecisionPanel decision={decision} />
        ) : (
          <div className="h-56 animate-pulse rounded-2xl border border-border bg-surface" />
        )}
      </div>
    </AppShell>
  );
}
