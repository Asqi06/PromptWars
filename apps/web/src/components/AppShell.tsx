'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  AlertOctagon,
  CalendarClock,
  Contrast,
  GraduationCap,
  Home,
  Languages,
  Leaf,
  MapPin,
  Mic,
  Trash2,
  Type,
  Users,
  Wind,
} from 'lucide-react';
import type { Language } from '@saanssaathi/schemas';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { useAppContext } from './AccessibilityProvider';
import { OnboardingModal } from './OnboardingModal';
import { VoiceCopilotDrawer } from './VoiceCopilotDrawer';

export function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const {
    language,
    setLanguage,
    dict,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    profile,
    deleteAllData,
  } = useAppContext();
  const [profileOpen, setProfileOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);

  const navItems = [
    { href: '/', label: dict.navHome, Icon: Activity },
    { href: '/planner', label: dict.navPlanner, Icon: CalendarClock },
    { href: '/room-doctor', label: dict.navRoomDoctor, Icon: Home },
    { href: '/swaps', label: dict.navSwaps, Icon: Leaf },
    { href: '/emergency', label: dict.navEmergency, Icon: AlertOctagon },
    { href: '/circles', label: dict.navCircles, Icon: Users },
    { href: '/school', label: dict.navSchool, Icon: GraduationCap },
  ];

  async function handleDelete() {
    await deleteAllData();
    setDeletedNotice(true);
    setTimeout(() => setDeletedNotice(false), 3500);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-white"
      >
        {dict.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 font-bold text-ink">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white">
                <Wind className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-base leading-tight">{dict.brandName}</span>
                <span className="block text-xs font-normal text-muted">{dict.tagline}</span>
              </span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 text-xs font-semibold text-ink hover:border-accent"
            >
              <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {profile.cityLabel} · {profile.label}
              </span>
            </button>

            <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-canvas px-2.5">
              <Languages className="h-4 w-4 text-muted" aria-hidden="true" />
              <span className="sr-only">Language</span>
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="tap-target bg-transparent text-xs font-semibold text-ink focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setLargeText(!largeText)}
              aria-pressed={largeText}
              title={dict.largeText}
              className={`tap-target inline-flex items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold ${
                largeText
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink'
              }`}
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{dict.largeText}</span>
            </button>

            <button
              type="button"
              onClick={() => setHighContrast(!highContrast)}
              aria-pressed={highContrast}
              title={dict.highContrast}
              className={`tap-target inline-flex items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold ${
                highContrast
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink'
              }`}
            >
              <Contrast className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">{dict.highContrast}</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-white hover:bg-[#0A4E45]"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{dict.voiceAsk}</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto border-t border-border/70 px-4 py-1.5"
        >
          {navItems.map(({ href, label, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`tap-target inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-accent text-white'
                    : 'text-ink hover:bg-canvas'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-6">
        {children}
      </main>

      <footer className="mt-10 border-t border-border bg-surface py-6 text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              SaansSaathi · Deterministic Physics Engine + Explainable GenAI
            </p>
            <p>
              Data: Open-Meteo (free), WHO AQG 2021 (15 µg/m³), US EPA EFH. Coarse geohash-5 only —
              zero GPS stored, zero medical diagnosis.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {deletedNotice && (
              <span role="status" className="font-semibold text-accent">
                Local & anonymous circle data cleared.
              </span>
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.deleteData}</span>
            </button>
          </div>
        </div>
      </footer>

      <OnboardingModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <VoiceCopilotDrawer open={voiceOpen} onClose={() => setVoiceOpen(false)} />
    </div>
  );
}
