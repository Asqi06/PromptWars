'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertOctagon,
  Contrast,
  Home,
  Languages,
  MapPin,
  Mic,
  Sun,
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

export function AppShell({ children }: { children: React.ReactNode }) {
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

  // 4 simple everyday tabs that club all features cleanly for elders & non-tech users
  const navItems = [
    {
      href: '/dashboard',
      label: dict.tabToday,
      Icon: Sun,
      active: pathname === '/dashboard' || pathname === '/planner',
      urgent: false,
    },
    {
      href: '/room-doctor',
      label: dict.tabHomeSwaps,
      Icon: Home,
      active: pathname === '/room-doctor' || pathname === '/swaps',
      urgent: false,
    },
    {
      href: '/circles',
      label: dict.tabCommunity,
      Icon: Users,
      active: pathname === '/circles' || pathname === '/school',
      urgent: false,
    },
    {
      href: '/emergency',
      label: dict.tabEmergency,
      Icon: AlertOctagon,
      active: pathname === '/emergency',
      urgent: true,
    },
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
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-5 focus:py-3 focus:text-base focus:font-bold focus:text-white"
      >
        {dict.skipToContent}
      </a>

      {/* Clean, uncluttered top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 font-bold text-ink">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-white shadow-sm">
                <Wind className="h-6 w-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-lg leading-tight">{dict.brandName}</span>
                <span className="block text-xs font-medium text-muted">{dict.tagline}</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="tap-target inline-flex items-center gap-2 rounded-full border-2 border-border bg-canvas px-4 text-sm font-semibold text-ink hover:border-accent"
            >
              <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>{profile.cityLabel}</span>
              <span className="text-xs font-medium text-accent underline">Change</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3">
              <Languages className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="sr-only">Language</span>
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="tap-target bg-transparent text-sm font-semibold text-ink focus:outline-none"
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
              aria-label={dict.largeText}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl border px-3 text-sm font-bold ${
                largeText
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span>A+</span>
            </button>

            <button
              type="button"
              onClick={() => setHighContrast(!highContrast)}
              aria-pressed={highContrast}
              aria-label={dict.highContrast}
              title={dict.highContrast}
              className={`tap-target inline-flex items-center justify-center rounded-xl border px-3 text-sm font-bold ${
                highContrast
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Contrast className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="tap-target inline-flex items-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-white shadow-sm hover:bg-[#0A4E45]"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{dict.voiceAsk}</span>
            </button>
          </div>
        </div>

        {/* Desktop 4-tab simple navigation */}
        <nav
          aria-label="Primary navigation"
          className="mx-auto hidden max-w-5xl grid-cols-4 gap-2 border-t border-border/70 px-4 py-2 md:grid"
        >
          {navItems.map(({ href, label, Icon, active, urgent }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`tap-target flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                active
                  ? urgent
                    ? 'bg-red-800 text-white shadow-sm'
                    : 'bg-accent text-white shadow-sm'
                  : urgent
                    ? 'border border-red-200 bg-red-50/70 text-red-900 hover:bg-red-100'
                    : 'bg-canvas text-ink hover:bg-[#EFECE3]'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-6 pb-28 md:pb-10">
        {children}
      </main>

      <footer className="mb-20 border-t border-border bg-surface py-6 text-sm text-muted md:mb-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4">
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              {dict.brandName} · {dict.tagline}
            </p>
            <p className="text-xs">
              Free public data (Open-Meteo, WHO 2021, US EPA). Privacy-safe: no GPS or medical
              records stored.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {deletedNotice && (
              <span role="status" className="font-semibold text-accent">
                Your saved data was cleared.
              </span>
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-900 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{dict.deleteData}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom 4-Tab Bar — big easy buttons for elders on phones */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t-2 border-border bg-surface/98 px-1 py-1.5 shadow-lg md:hidden"
      >
        {navItems.map(({ href, label, Icon, active, urgent }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-center text-[11px] font-bold leading-tight ${
              active
                ? urgent
                  ? 'bg-red-800 text-white'
                  : 'bg-accent text-white'
                : urgent
                  ? 'text-red-800'
                  : 'text-ink'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <OnboardingModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <VoiceCopilotDrawer open={voiceOpen} onClose={() => setVoiceOpen(false)} />
    </div>
  );
}
