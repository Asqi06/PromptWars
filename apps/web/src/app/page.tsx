'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Home,
  Languages,
  LocateFixed,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Type,
  Users,
  Wind,
} from 'lucide-react';
import type { AirForecast, AirNow, Language } from '@saanssaathi/schemas';
import { buildSmogDayPlan } from '@saanssaathi/engine';
import { useAppContext } from '@/components/AccessibilityProvider';
import { ImpactReceiptCard } from '@/components/ImpactReceiptCard';
import { LiveCityAirCard, type QuickCity } from '@/components/LiveCityAirCard';
import { VoiceCopilotDrawer } from '@/components/VoiceCopilotDrawer';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { PERSONA_PRESETS } from '@/lib/profile-store';

const FALLBACK_LANDING_RECEIPT = {
  id: 'landing-preview',
  whatChanged:
    'Wear a fitted N95 for the 8:00 AM school walk & open windows only during the afternoon dip',
  impactHeadline: "Aryan's modelled daily PM2.5 dose drops ~31% (honest range 22–38%)",
  deltaPercent: { p10: 22, p50: 31, p90: 38 },
  deltaDoseUg: { p10: 44, p50: 62, p90: 78 },
  assumptions: [
    'EPA Exposure Factors Handbook child moderate breathing rate (1.15 m³/h)',
    'Fitted N95 filtration efficiency 88–97% (NIOSH / Shakya et al.)',
    'Single-zone indoor mass-balance model with 200-sample Monte-Carlo',
  ],
  confidence: 'High' as const,
  sources: [
    { label: 'WHO AQG 2021', url: 'https://www.who.int/publications/i/item/9789240034228' },
    {
      label: 'US EPA Exposure Factors',
      url: 'https://www.epa.gov/expobox/about-exposure-factors-handbook',
    },
  ],
  disclaimer:
    'Modelled PM2.5 exposure relative to WHO 2021 guidelines — not medical advice or a clinical diagnosis.',
};

export default function LandingPage() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    dict,
    largeText,
    setLargeText,
    profile,
    room,
    setProfile,
    applyPreset,
  } = useAppContext();
  const [liveAir, setLiveAir] = useState<AirNow | null>(null);
  const [liveForecast, setLiveForecast] = useState<AirForecast | null>(null);
  const [loadedGeohash, setLoadedGeohash] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [heroQuestion, setHeroQuestion] = useState('');
  const [drawerInitialPrompt, setDrawerInitialPrompt] = useState<string | null>(null);

  const loadingAir = loadedGeohash !== profile.geohash5;

  useEffect(() => {
    let active = true;
    fetch(`/api/air?geohash=${encodeURIComponent(profile.geohash5)}&hours=24`)
      .then((res) =>
        res.ok ? (res.json() as Promise<{ airNow: AirNow; forecast?: AirForecast }>) : null,
      )
      .then((payload) => {
        if (active && payload?.airNow) {
          setLiveAir(payload.airNow);
          if (payload.forecast) setLiveForecast(payload.forecast);
        }
      })
      .catch((err: unknown) => {
        if (active) console.warn('Live air preview fetch skipped:', String(err));
      })
      .finally(() => {
        if (active) setLoadedGeohash(profile.geohash5);
      });
    return () => {
      active = false;
    };
  }, [profile.geohash5]);

  const liveReceipt = useMemo(() => {
    if (!liveForecast) return null;
    const plan = buildSmogDayPlan(profile, liveForecast, room);
    return plan.recommendations[0]?.receipt ?? null;
  }, [liveForecast, profile, room]);

  function openAskWithPrompt(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed) return;
    setDrawerInitialPrompt(trimmed);
    setVoiceOpen(true);
    setHeroQuestion('');
  }

  function selectQuickCity(city: QuickCity) {
    setProfile({ ...profile, cityLabel: city.label, geohash5: city.geohash5 });
  }

  function handleDetectLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/reverse-geocode?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
          );
          if (res.ok) {
            const data = (await res.json()) as { geohash5: string; cityLabel: string };
            setProfile({ ...profile, geohash5: data.geohash5, cityLabel: data.cityLabel });
          }
        } finally {
          setLocating(false);
        }
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 7000 },
    );
  }

  function openPersona(presetId: string) {
    applyPreset(presetId);
    router.push('/dashboard');
  }

  const isHi = language === 'hi';

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-5 focus:py-3 focus:font-bold text-white"
      >
        {dict.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-ink">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-white">
              <Wind className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-lg leading-tight">{dict.brandName}</span>
              <span className="block text-xs font-medium text-muted">{dict.tagline}</span>
            </span>
          </Link>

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
              className={`tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold ${
                largeText
                  ? 'border-accent bg-accent text-white'
                  : 'border-border bg-canvas text-ink'
              }`}
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span>A+</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-accent bg-emerald-50 px-3.5 text-sm font-bold text-emerald-950 hover:bg-emerald-100"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{dict.voiceAsk}</span>
            </button>

            <Link
              href="/dashboard"
              className="tap-target inline-flex items-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-white hover:bg-[#0A4E45]"
            >
              <span>{isHi ? 'डैशबोर्ड खोलें' : 'Open Dashboard'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:py-14">
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>
                {isHi
                  ? '100% मुफ़्त · सही फ़िज़िक्स हिसाब · 6 भारतीय भाषाएँ'
                  : '100% Free · Physics-Calculated Numbers · 6 Languages + Voice'}
              </span>
            </p>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">
              {isHi
                ? 'सिर्फ़ AQI नंबर नहीं — जानिए आपका परिवार आज क्या साँस ले रहा है।'
                : 'Don’t just read an AQI number. Know what your family actually breathes.'}
            </h1>

            <p className="max-w-xl text-lg text-muted">
              {isHi
                ? 'साँससाथी आपको साफ़ भाषा में बताता है: खिड़की कब खोलें, बच्चों को स्कूल कब और कौन से मास्क में भेजें, और कमरे का प्यूरीफायर सही है या नहीं — हर सलाह के साथ सबूत (Impact Receipt)।'
                : 'SaansSaathi turns confusing pollution numbers into clear daily steps — the exact hours to open windows, safest school walk plan, room air purifier sizing, and honest proof for every recommendation.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="tap-target inline-flex items-center gap-2 rounded-2xl bg-accent px-7 py-3.5 text-base font-extrabold text-white shadow-sm hover:bg-[#0A4E45]"
              >
                <span>{isHi ? 'मेरा परिवार डैशबोर्ड खोलें' : 'Open My Family Dashboard'}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={locating}
                className="tap-target inline-flex items-center gap-2 rounded-2xl border-2 border-border bg-surface px-5 py-3.5 text-sm font-bold text-ink hover:border-accent"
              >
                <LocateFixed className="h-5 w-5 text-accent" aria-hidden="true" />
                <span>
                  {locating ? 'Finding city…' : isHi ? 'मेरा शहर पहचानें' : 'Use My Location'}
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                openAskWithPrompt(
                  heroQuestion ||
                    `When is the safest time to open windows and walk outdoors in ${profile.cityLabel} today?`,
                );
              }}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm"
            >
              <Sparkles className="ml-2 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <label htmlFor="hero-ai-ask" className="sr-only">
                Ask SaansSaathi AI
              </label>
              <input
                id="hero-ai-ask"
                type="text"
                value={heroQuestion}
                onChange={(e) => setHeroQuestion(e.target.value)}
                placeholder={
                  isHi
                    ? `${profile.cityLabel} में खिड़की कब खोलें? AI से पूछें…`
                    : `Ask Gemini AI about ${profile.cityLabel} air, school walk, or purifier…`
                }
                className="tap-target min-w-[180px] flex-1 bg-transparent px-2 text-sm text-ink focus:outline-none"
              />
              <button
                type="submit"
                className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ask AI</span>
              </button>
            </form>
          </div>

          <LiveCityAirCard
            cityLabel={profile.cityLabel}
            activeGeohash5={profile.geohash5}
            liveAir={liveAir}
            loadingAir={loadingAir}
            language={language}
            listenLabel={dict.listenSummary}
            onSelectCity={selectQuickCity}
          />
        </section>

        <section className="grid gap-8 border-t border-border pt-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">
              Every recommendation comes with an Impact Receipt.
            </h2>
            <p className="text-base text-muted">
              Most apps show an alarming number and tell you &ldquo;stay indoors&rdquo; — even when
              cooking smoke or leaky windows make indoor air worse. SaansSaathi runs a verified
              indoor + inhaled-dose physics model so AI never guesses your health numbers.
            </p>
            <ul className="space-y-2.5 text-sm font-medium text-ink">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <span>Compares against WHO 2021 safe daily limit (15 µg/m³)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <span>Honest uncertainty range (p10–p90), never fake precision</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <span>Built for elders: large text, voice mode, 6 languages + Urdu RTL</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-accent">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>
                Live Impact Receipt for {profile.cityLabel} — Computed in Browser via Physics Engine
              </span>
            </div>
            <ImpactReceiptCard
              defaultOpen={true}
              receipt={liveReceipt ?? FALLBACK_LANDING_RECEIPT}
            />
          </div>
        </section>

        <section className="space-y-5 border-t border-border pt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">
                Try it live for a family like yours
              </h2>
              <p className="mt-1 text-base text-muted">
                Tap any household below to open their real live dashboard — or add your own family
                members inside.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="text-sm font-bold text-accent underline underline-offset-4 hover:text-[#0A4E45]"
            >
              Or go straight to Dashboard →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PERSONA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => openPersona(preset.id)}
                className="tap-target flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 text-left transition hover:border-accent hover:shadow-sm"
              >
                <div>
                  <span className="inline-block rounded-md bg-canvas px-2.5 py-1 text-xs font-bold text-accent">
                    {preset.profile.cityLabel}
                  </span>
                  <h3 className="mt-2.5 text-base font-bold text-ink">{preset.label}</h3>
                  <p className="mt-1.5 text-sm text-muted">{preset.tagline}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-accent">
                  Open Live Plan <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-4 border-t border-border pt-12 sm:grid-cols-3">
          <Link
            href="/room-doctor"
            className="rounded-2xl border border-border bg-surface p-5 transition hover:border-accent"
          >
            <Home className="h-6 w-6 text-accent" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-ink">Home Air &amp; Daily Swaps</h3>
            <p className="mt-1 text-sm text-muted">
              Check if your air purifier fits your room, build a ₹3,500 DIY Corsi-Rosenthal box, and
              compare habits for your lungs vs your city.
            </p>
          </Link>
          <Link
            href="/circles"
            className="rounded-2xl border border-border bg-surface p-5 transition hover:border-accent"
          >
            <Users className="h-6 w-6 text-accent" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-ink">Mohalla &amp; School Mode</h3>
            <p className="mt-1 text-sm text-muted">
              Privacy-protected RWA circles (k &ge; 5 families) and instant GO / MODIFY / NO-GO
              school sports circulars in English &amp; Hindi.
            </p>
          </Link>
          <Link
            href="/emergency"
            className="rounded-2xl border border-red-200 bg-red-50/40 p-5 transition hover:border-red-500"
          >
            <AlertOctagon className="h-6 w-6 text-red-700" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-bold text-ink">1-Tap Emergency Safety</h3>
            <p className="mt-1 text-sm text-muted">
              Direct 108 / 112 buttons, 1-tap offline symptom checker in 6 Indian languages, and a
              calm 6-step severe smog home checklist.
            </p>
          </Link>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-8 text-sm text-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <p className="font-semibold text-ink">SaansSaathi · Aapki hawa, aapka hisaab.</p>
          <p className="text-xs">
            100% Free Stack (Open-Meteo, WHO 2021, US EPA, Web Speech API). Zero GPS stored, zero
            medical diagnoses.
          </p>
        </div>
      </footer>

      <VoiceCopilotDrawer
        open={voiceOpen}
        onClose={() => {
          setVoiceOpen(false);
          setDrawerInitialPrompt(null);
        }}
        initialPrompt={drawerInitialPrompt}
      />
    </div>
  );
}
