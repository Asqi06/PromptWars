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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/school', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ geohash5: profile.geohash5 }),
    })
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as SchoolDecision & { error?: string };
        if (!r.ok || !body.status) {
          throw new Error(body.error || 'Could not load school air decision.');
        }
        return body;
      })
      .then((d) => {
        if (active) {
          setErrorMsg(null);
          setDecision(d);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load school decision.');
        }
      });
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
            assembly in <strong>{profile.cityLabel}</strong> ({profile.geohash5}), with
            ready-to-send English &amp; Hindi parent circulars.
          </p>
        </header>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm font-medium text-amber-950"
          >
            {errorMsg}
          </div>
        ) : decision ? (
          <SchoolDecisionPanel decision={decision} />
        ) : (
          <div className="h-56 animate-pulse rounded-2xl border border-border bg-surface" />
        )}
      </div>
    </AppShell>
  );
}
