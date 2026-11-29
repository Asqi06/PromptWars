'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, Thermometer, Volume2, Wind } from 'lucide-react';
import type { AirNow, Language } from '@saanssaathi/schemas';
import { formatProviderBadge, getAirStatusMeta } from '@/lib/air-display';
import { speakText } from '@/lib/voice';

export interface QuickCity {
  label: string;
  geohash5: string;
}

export const QUICK_CITIES: readonly QuickCity[] = [
  { label: 'New Delhi', geohash5: 'ttnfu' },
  { label: 'Lucknow', geohash5: 'tu9v5' },
  { label: 'Patna', geohash5: 'tutg4' },
  { label: 'Kolkata', geohash5: 'tun8z' },
  { label: 'Mumbai', geohash5: 'te7ud' },
];

export function LiveCityAirCard({
  cityLabel,
  activeGeohash5,
  liveAir,
  loadingAir,
  language,
  listenLabel,
  onSelectCity,
}: {
  cityLabel: string;
  activeGeohash5: string;
  liveAir: AirNow | null;
  loadingAir: boolean;
  language: Language;
  listenLabel: string;
  onSelectCity: (city: QuickCity) => void;
}) {
  const airMeta = liveAir ? getAirStatusMeta(liveAir.pm25, language === 'hi') : null;

  return (
    <div className="rounded-3xl border-2 border-border bg-surface p-6 shadow-md lg:col-span-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-ink">{cityLabel}</h2>
        </div>
        {liveAir && airMeta && (
          <button
            type="button"
            onClick={() =>
              speakText(
                `${cityLabel} live PM2.5 is ${Math.round(liveAir.pm25)} micrograms per cubic meter. Air status is ${airMeta.label}. ${airMeta.summary}`,
                language,
              )
            }
            aria-label="Listen to live air check"
            className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 text-xs font-bold text-ink hover:border-accent"
          >
            <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{listenLabel}</span>
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_CITIES.map((city) => (
          <button
            key={city.geohash5}
            type="button"
            onClick={() => onSelectCity(city)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              activeGeohash5 === city.geohash5
                ? 'border-accent bg-accent text-white'
                : 'border-border bg-canvas text-ink hover:border-accent'
            }`}
          >
            {city.label}
          </button>
        ))}
      </div>

      {loadingAir && !liveAir ? (
        <div className="mt-5 h-36 animate-pulse rounded-2xl bg-canvas" />
      ) : liveAir && airMeta ? (
        <div className="mt-5 space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted">
                Live Outdoor PM2.5
              </div>
              <div className="text-4xl font-extrabold text-ink">
                {Math.round(liveAir.pm25)}{' '}
                <span className="text-base font-medium text-muted">µg/m³</span>
              </div>
            </div>
            <span className={`rounded-xl px-3.5 py-1.5 text-sm font-extrabold ${airMeta.badge}`}>
              {airMeta.label}
            </span>
          </div>

          <div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-600 via-amber-500 to-red-800">
              <div
                className="absolute top-0 h-3 w-2 -translate-x-1/2 rounded-full border-2 border-white bg-ink shadow"
                style={{ left: `${airMeta.pct}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-muted">
              <span>Good (15)</span>
              <span>Moderate (90)</span>
              <span>Severe (250+)</span>
            </div>
          </div>

          <p className="rounded-xl bg-canvas p-3.5 text-sm font-semibold text-ink">
            {airMeta.summary}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1">
              <Wind className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Wind {liveAir.windSpeedKmh} km/h
            </span>
            {liveAir.temperatureC !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Thermometer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                {Math.round(liveAir.temperatureC)}°C
                {liveAir.humidityPct !== undefined
                  ? ` · ${Math.round(liveAir.humidityPct)}% RH`
                  : ''}
              </span>
            )}
            <span className="text-accent">
              {formatProviderBadge(liveAir.provider, liveAir.sourceQuality)}
            </span>
          </div>

          <Link
            href="/dashboard"
            className="tap-target flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-bold text-white hover:opacity-90"
          >
            <span>See {cityLabel} Family Plan &amp; Window Timings</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
