'use client';

import React, { useState } from 'react';
import { MapPin, Search, Users, X } from 'lucide-react';
import { PERSONA_PRESETS } from '@/lib/profile-store';
import { useAppContext } from './AccessibilityProvider';

interface GeocodeItem {
  name: string;
  admin1?: string;
  country: string;
  geohash5: string;
}

export function OnboardingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, setProfile, applyPreset } = useAppContext();
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodeItem[]>([]);
  const [searching, setSearching] = useState(false);

  if (!open) return null;

  async function handleSearchCity(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(cityQuery)}`);
      const data = (await res.json()) as { results?: GeocodeItem[] };
      setCityResults(data.results ?? []);
    } finally {
      setSearching(false);
    }
  }

  function selectCity(item: GeocodeItem) {
    setProfile({
      ...profile,
      geohash5: item.geohash5,
      cityLabel: item.admin1 ? `${item.name}, ${item.admin1}` : item.name,
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="onboarding-title" className="text-xl font-bold text-ink">
              Choose Family Persona or Location
            </h2>
            <p className="text-sm text-muted">
              Privacy-first: we store only a coarse ~5 km area code (geohash-5), never exact GPS or
              medical text.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="tap-target inline-flex items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
            <Users className="h-4 w-4 text-accent" aria-hidden="true" />
            Quick-Start Hackathon Personas
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {PERSONA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyPreset(preset.id);
                  onClose();
                }}
                className="tap-target rounded-xl border border-border bg-canvas p-3.5 text-left transition hover:border-accent hover:bg-emerald-50/40"
              >
                <div className="font-semibold text-ink">{preset.label}</div>
                <div className="mt-1 text-xs text-muted">{preset.tagline}</div>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSearchCity} className="mt-6 space-y-2">
          <label htmlFor="city-search" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
            Change City / Locality (Free Open-Meteo Geocoding)
          </label>
          <div className="flex gap-2">
            <input
              id="city-search"
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="e.g. Delhi, Lucknow, Patna, Kolkata, Ahmedabad..."
              className="tap-target flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={searching}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-[#0A4E45]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{searching ? 'Finding…' : 'Search'}</span>
            </button>
          </div>

          {cityResults.length > 0 && (
            <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-canvas">
              {cityResults.map((item) => (
                <li key={`${item.name}-${item.geohash5}`}>
                  <button
                    type="button"
                    onClick={() => selectCity(item)}
                    className="tap-target flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-emerald-50/50"
                  >
                    <span className="font-medium text-ink">
                      {item.name}
                      {item.admin1 ? `, ${item.admin1}` : ''} ({item.country})
                    </span>
                    <span className="rounded bg-surface px-2 py-0.5 font-mono text-xs text-muted">
                      {item.geohash5}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
      </div>
    </div>
  );
}
