'use client';

import React, { useState } from 'react';
import { LocateFixed, MapPin, Plus, Search, Trash2, Users, X } from 'lucide-react';
import type { AgeGroup, FamilyMember } from '@saanssaathi/schemas';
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
  const [tab, setTab] = useState<'city' | 'family' | 'presets'>('city');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodeItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState('');

  // Add-member form state
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<AgeGroup>('adult');
  const [newAsthma, setNewAsthma] = useState(false);
  const [newCopd, setNewCopd] = useState(false);
  const [newPregnant, setNewPregnant] = useState(false);

  if (!open) return null;

  async function handleSearchCity(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    setLocationMsg('');
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(cityQuery)}`);
      const data = (await res.json()) as { results?: GeocodeItem[] };
      setCityResults(data.results ?? []);
    } finally {
      setSearching(false);
    }
  }

  function handleUseMyLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationMsg(
        'Location permission is not supported in this browser — search your city below.',
      );
      return;
    }
    setLocating(true);
    setLocationMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/reverse-geocode?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
          );
          if (!res.ok) throw new Error('Reverse geocode failed');
          const data = (await res.json()) as { geohash5: string; cityLabel: string };
          setProfile({
            ...profile,
            geohash5: data.geohash5,
            cityLabel: data.cityLabel,
          });
          setLocationMsg(`Updated to ${data.cityLabel} (coarse ~5 km area only — GPS discarded).`);
        } catch {
          setLocationMsg('Could not look up your city name — please type your city below.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setLocationMsg('Location access denied — type your city name below instead.');
      },
      { enableHighAccuracy: false, timeout: 7000 },
    );
  }

  function selectCity(item: GeocodeItem) {
    setProfile({
      ...profile,
      geohash5: item.geohash5,
      cityLabel: item.admin1 ? `${item.name}, ${item.admin1}` : item.name,
    });
    onClose();
  }

  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const member: FamilyMember = {
      id: `m-${Date.now().toString(36)}`,
      name: trimmed,
      ageGroup: newAge,
      sensitivity: {
        asthma: newAsthma,
        copd: newCopd,
        pregnant: newPregnant,
      },
      defaultMask: newAsthma || newCopd ? 'n95_fitted' : 'none',
    };
    setProfile({
      ...profile,
      label: `${trimmed} & Family`,
      members: [...profile.members, member],
    });
    setNewName('');
    setNewAsthma(false);
    setNewCopd(false);
    setNewPregnant(false);
  }

  function handleRemoveMember(id: string) {
    if (profile.members.length <= 1) return;
    setProfile({
      ...profile,
      members: profile.members.filter((m) => m.id !== id),
    });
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
              Your City &amp; Family Setup
            </h2>
            <p className="text-sm text-muted">
              Privacy-first: we save only your approximate ~5 km area (no exact GPS, no medical
              records).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="tap-target inline-flex items-center justify-center rounded-xl border border-border text-ink hover:bg-canvas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Clean Setup Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-2" role="tablist">
          {[
            { id: 'city' as const, label: '1. City / GPS' },
            { id: 'family' as const, label: `2. Family (${profile.members.length})` },
            { id: 'presets' as const, label: '3. Quick Demos' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`tap-target rounded-xl border px-3 py-2 text-sm font-bold ${
                tab === t.id
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'city' && (
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border-2 border-accent bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
            >
              <LocateFixed className="h-5 w-5 text-accent" aria-hidden="true" />
              <span>
                {locating ? 'Detecting your city…' : 'Use My Current Location (Free, Privacy-Safe)'}
              </span>
            </button>

            {locationMsg && (
              <p
                role="status"
                className="rounded-xl bg-canvas px-3.5 py-2 text-xs font-semibold text-accent"
              >
                {locationMsg}
              </p>
            )}

            <form onSubmit={handleSearchCity} className="space-y-2">
              <label
                htmlFor="city-search"
                className="flex items-center gap-2 text-sm font-bold text-ink"
              >
                <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                Or search any Indian city / town
              </label>
              <div className="flex gap-2">
                <input
                  id="city-search"
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Delhi, Lucknow, Jaipur, Patna, Mumbai, Kolkata..."
                  className="tap-target flex-1 rounded-xl border border-border bg-surface px-4 text-base text-ink"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-bold text-white hover:bg-[#0A4E45]"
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
                        className="tap-target flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-emerald-50"
                      >
                        <span className="font-semibold text-ink">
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
        )}

        {tab === 'family' && (
          <div className="mt-5 space-y-5">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-ink">Current Family Members</h3>
              {profile.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-4 py-3"
                >
                  <div>
                    <div className="font-bold text-ink">{m.name}</div>
                    <div className="text-xs capitalize text-muted">
                      {m.ageGroup}
                      {m.sensitivity.asthma ? ' · Asthma' : ''}
                      {m.sensitivity.copd ? ' · COPD' : ''}
                      {m.sensitivity.pregnant ? ' · Pregnant' : ''}
                    </div>
                  </div>
                  {profile.members.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      aria-label={`Remove ${m.name}`}
                      className="tap-target inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-3 text-red-800 hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddMember}
              className="space-y-3 rounded-2xl border border-border bg-canvas p-4"
            >
              <h3 className="text-sm font-bold text-ink">Add a Family Member</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Name (e.g. Mummy, Aarav, Dadaji)"
                  aria-label="Member name"
                  className="tap-target rounded-xl border border-border bg-surface px-3.5 text-sm text-ink"
                />
                <select
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value as AgeGroup)}
                  aria-label="Member age group"
                  className="tap-target rounded-xl border border-border bg-surface px-3 text-sm text-ink"
                >
                  <option value="toddler">Toddler (1–4 yrs)</option>
                  <option value="child">Child (5–12 yrs)</option>
                  <option value="teen">Teen (13–17 yrs)</option>
                  <option value="adult">Adult (18–59 yrs)</option>
                  <option value="elder">Senior / Elder (60+ yrs)</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newAsthma}
                    onChange={(e) => setNewAsthma(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>Asthma</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newCopd}
                    onChange={(e) => setNewCopd(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>COPD / Breathing condition</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newPregnant}
                    onChange={(e) => setNewPregnant(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>Pregnant</span>
                </label>
              </div>
              <button
                type="submit"
                className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-[#0A4E45]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Member</span>
              </button>
            </form>
          </div>
        )}

        {tab === 'presets' && (
          <div className="mt-5">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
              <Users className="h-4 w-4 text-accent" aria-hidden="true" />
              Ready-Made Family Profiles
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
                  className="tap-target rounded-xl border border-border bg-canvas p-4 text-left transition hover:border-accent hover:bg-emerald-50/40"
                >
                  <div className="font-bold text-ink">{preset.label}</div>
                  <div className="mt-1 text-xs text-muted">{preset.tagline}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
