'use client';

import React from 'react';
import { Home } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { RoomDoctorWorkbench } from '@/components/RoomDoctorWorkbench';
import { useForecastData } from '@/lib/use-plan-data';

export default function RoomDoctorPage() {
  const { profile } = useAppContext();
  const { forecast } = useForecastData(profile.geohash5);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border border-border bg-surface p-5">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <Home className="h-6 w-6 text-accent" aria-hidden="true" />
            <span>Room Doctor — Indoor Air Mass-Balance Simulator</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            Adjust room size, purifier CADR, leakiness, cooking fuel, or scan a photo — watch the
            deterministic indoor PM2.5 curve update instantaneously in your browser.
          </p>
        </header>

        {forecast ? (
          <RoomDoctorWorkbench forecast={forecast} />
        ) : (
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        )}
      </div>
    </AppShell>
  );
}
