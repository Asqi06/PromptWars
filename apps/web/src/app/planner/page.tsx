'use client';

import React from 'react';
import { CalendarClock, Clock, ShieldCheck, Wind } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAppContext } from '@/components/AccessibilityProvider';
import { AccessibleChart } from '@/components/AccessibleChart';
import { ImpactReceiptCard } from '@/components/ImpactReceiptCard';
import { usePlanData } from '@/lib/use-plan-data';

const SLOT_STYLE = {
  open_windows: 'bg-emerald-50 text-emerald-950 border-emerald-300',
  ok_outdoor: 'bg-teal-50 text-teal-950 border-teal-300',
  mask_outdoor: 'bg-amber-50 text-amber-950 border-amber-300',
  stay_indoors: 'bg-red-50 text-red-950 border-red-300',
} as const;

const SLOT_LABEL = {
  open_windows: 'Best: Open Windows',
  ok_outdoor: 'Outdoor OK',
  mask_outdoor: 'Use Fitted N95',
  stay_indoors: 'Stay Indoors',
} as const;

export default function PlannerPage() {
  const { profile, room, language } = useAppContext();
  const { data, loading } = usePlanData(profile, room);

  const chartData =
    data?.plan.hourlySlots.map((slot) => ({
      label: `${String(slot.hourOfDay).padStart(2, '0')}:00`,
      outdoor: slot.outdoorPm25,
      indoor: slot.indoorPm25,
    })) ?? [];

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
                <CalendarClock className="h-6 w-6 text-accent" aria-hidden="true" />
                <span>Smog Day Planner — Hour-by-Hour</span>
              </h1>
              <p className="mt-1 text-sm text-muted">
                Combines PM2.5 forecast, wind speed, and atmospheric boundary-layer height for{' '}
                <strong>{profile.cityLabel}</strong> ({profile.geohash5}).
              </p>
            </div>
            {data && (
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-950">
                  <Wind className="h-4 w-4" aria-hidden="true" />
                  Best Window: {data.plan.bestVentilationWindow.startHour}:00–
                  {data.plan.bestVentilationWindow.endHour}:00
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-2 text-ink">
                  <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
                  Safest Outdoor Hour:{' '}
                  {String(data.plan.safestOutdoorHour.hourOfDay).padStart(2, '0')}
                  :00 ({data.plan.safestOutdoorHour.pm25} µg/m³)
                </span>
              </div>
            )}
          </div>
        </header>

        {loading && !data ? (
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
        ) : data ? (
          <>
            <AccessibleChart
              title="24-Hour Outdoor vs Indoor PM2.5 Curve"
              summary={`Peak outdoor PM2.5 ${data.plan.peakOutdoorPm25} µg/m³. Best ventilation window ${data.plan.bestVentilationWindow.startHour}:00–${data.plan.bestVentilationWindow.endHour}:00 (${data.plan.bestVentilationWindow.avgOutdoorPm25} µg/m³).`}
              data={chartData}
              series={[
                { key: 'outdoor', label: 'Outdoor PM2.5 (µg/m³)', color: '#C2410C' },
                { key: 'indoor', label: 'Modelled Indoor PM2.5 (µg/m³)', color: '#0F6B5E' },
              ]}
            />

            <section className="space-y-3" aria-label="Recommended Routine Adjustments">
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
                <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
                <span>Actionable Changes with Impact Receipts</span>
              </h2>
              {data.plan.recommendations.map((rec) => (
                <div
                  key={rec.receipt.id}
                  className="space-y-2 rounded-2xl border border-border bg-surface p-4"
                >
                  <p className="font-semibold text-ink">
                    {language === 'hi' ? rec.actionHi : rec.action}
                  </p>
                  <ImpactReceiptCard receipt={rec.receipt} defaultOpen={true} />
                </div>
              ))}
            </section>

            <section
              className="rounded-2xl border border-border bg-surface p-5"
              aria-label="Hourly Schedule Grid"
            >
              <h2 className="mb-3 text-base font-bold text-ink">Hour-by-Hour Guidance</h2>
              <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {data.plan.hourlySlots.map((slot) => (
                  <div
                    key={slot.timestamp}
                    className={`rounded-xl border p-3 text-xs ${SLOT_STYLE[slot.recommendation]}`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{String(slot.hourOfDay).padStart(2, '0')}:00</span>
                      <span>{SLOT_LABEL[slot.recommendation]}</span>
                    </div>
                    <div className="mt-1.5 flex justify-between">
                      <span>Out: {slot.outdoorPm25} µg/m³</span>
                      <span>In: {slot.indoorPm25} µg/m³</span>
                    </div>
                    <div className="mt-1 opacity-80">
                      Wind {slot.windSpeedKmh} km/h · BLH {slot.boundaryLayerHeightM} m
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
