# SaansSaathi — Family & Community Air Copilot

> **Aapki hawa, aapka hisaab.**  
> *We don't let AI guess the numbers. Every advice comes with a receipt.*

**PromptWars Hackathon | 100% Free Stack (\$0, Zero Credit Card)**

[![Engine Coverage](https://img.shields.io/badge/engine_coverage-97.2%25-0F6B5E)](#testing--eval-evidence)
[![LLM Evals](https://img.shields.io/badge/evals-65%2F65_(100%25)-0F6B5E)](./evals/SCORECARD.md)
[![Red-Flag Recall](https://img.shields.io/badge/red--flag_recall-100%25-0F6B5E)](./evals/SCORECARD.md)
[![WCAG 2.2 AA](https://img.shields.io/badge/WCAG_2.2_AA-0_axe_violations-0F6B5E)](./docs/A11Y_REPORT.md)
[![Tech Stack](https://img.shields.io/badge/stack-100%25_free_%240-0F6B5E)](#100-free-tech-stack)

---

## Winning Thesis
Most teams build an AQI dashboard + chatbot that hallucinates numbers. **SaansSaathi** separates calculation from conversation:
1. **Deterministic Physics Engine (`packages/engine`):** Calculates inhaled PM2.5 dose (`Dose = C × VR × t × (1 − η)`), single-zone indoor mass-balance (`dC_in/dt`), and 200-sample Monte-Carlo uncertainty (`p10`–`p90` in `< 50 ms`) against the **WHO 2021 24-hour guideline (15 µg/m³)**.
2. **Explainable GenAI Orchestrator (`packages/orchestrator`):** Uses `@google/genai` Interactions API (`gemini-4-hydrogen` / `gemini-3.5-flash-lite`) with **6 read-only tools**, structured JSON output, pre-LLM multilingual medical red-flag rules, and a **post-processing numeric-faithfulness validator** that rejects ungrounded numbers and falls back deterministically.
3. **Impact Receipt on Every Recommendation:** Exact delta, `p10–p90` range, physics assumptions, confidence tier, cited sources, and non-diagnostic disclaimer.

---

## Problem Statement Alignment Matrix
| Requirement | SaansSaathi Feature | Proof in App |
|---|---|---|
| Low-emission daily routines | **Smog Day Planner** + **Swap Engine** | `/planner` — 24h PM2.5 + boundary-layer curve + dose-saved receipts |
| Indoor air quality hacks | **Room Doctor** + **Photo Room Scan** | `/room-doctor` — live `<50ms` indoor curve, CADR sizing, DIY Corsi-Rosenthal box, plant myth-buster |
| Sustainable alternatives | **Swap Engine with Two Ledgers** | `/swaps` — separate *Mera Dose* vs *Shehar ka Kharcha* with explicit honesty callouts |
| Tailored to location & lifestyle | **Coarse Geohash-5 + Family Routine** | Persona presets (Sunita, Dadaji, Rakesh, Ms. Kaur) + free Open-Meteo geocoding |
| Directly explain impact of choices | **Expandable Impact Receipt** | Attached to every recommendation across Home, Planner, Room Doctor, Swaps, School & Copilot |
| Families and communities | **Mohalla Circles (`k >= 5`)** & **School Air Mode** | `/circles` (k-anonymity lock below 5 families) & `/school` (GO/MODIFY/NO-GO + EN/HI notices) |

---

## 100% Free Tech Stack (Zero Credit Card)
- **Monorepo & Web PWA:** pnpm workspaces, strict TypeScript, Next.js 15 (App Router), Tailwind CSS, Radix UI, Recharts, offline Service Worker + Web App Manifest
- **Hosting:** Vercel Hobby Free Tier (`apps/web`)
- **Air / Weather / Geocoding Data:** Open-Meteo Air Quality, Weather Forecast (`boundary_layer_height`, `wind_speed_10m`), and Geocoding APIs — **100% free, zero API key** (with optional free OpenAQ & NASA FIRMS enhancers + labelled `"estimated"` outage fallback)
- **GenAI:** Google AI Studio Free Tier (`@google/genai` Interactions API) + automatic deterministic fallback when offline or without `GEMINI_API_KEY`
- **Voice:** Browser-native **Web Speech API** (STT + TTS across `en-IN`, `hi-IN`, `gu-IN`, `bn-IN`, `pa-IN`, `ur-IN`)
- **Storage & Cache:** Local-first `localStorage` + JSON store + in-memory LRU cache, with pluggable optional **Supabase Free** and **Upstash Redis Free** adapters

---

## Testing, Eval & Performance Evidence
| Gate | Command | Verified Result |
|---|---|---|
| Schemas, Providers, Orchestrator, Storage, Web Unit + Integration | `pnpm test` | **51 / 51 passed** |
| Exposure Engine Coverage (`fast-check` + 5 Golden Scenarios) | `pnpm --filter @saanssaathi/engine test:coverage` | **97.2% lines / 100% functions**, 200-sample MC `< 50 ms` |
| LLM & Guardrails Eval Harness (65 Golden Cases) | `pnpm eval` | **65 / 65 (100%)**, **100% red-flag recall**, **0 escaped hallucinations** ([SCORECARD.md](./evals/SCORECARD.md)) |
| E2E + WCAG 2.2 AA Accessibility (`@axe-core/playwright`) | `pnpm --filter @saanssaathi/web test:e2e` | **9 / 9 passed**, **0 critical/serious axe violations across all 7 routes** ([A11Y_REPORT.md](./docs/A11Y_REPORT.md)) |
| Initial JS Bundle Budget (`/` Home Route) | `pnpm --filter @saanssaathi/web build` | **125 kB First Load JS** (`< 150 kB` target) |
| Security & Threat Model | [docs/THREAT_MODEL.md](./docs/THREAT_MODEL.md) | OWASP Top 10 + OWASP LLM Top 10 + CSP/HSTS + rate limiting |

---

## Quick Start (Zero Keys Required)
```bash
pnpm install
pnpm test
pnpm eval
pnpm dev
```
Open `http://localhost:3000`. Everything works out of the box with **zero API keys**.

To enable live Gemini responses & Photo Room Scan on the **Google AI Studio Free Tier**, copy `.env.example` to `.env.local` and set:
```bash
GEMINI_API_KEY=your_free_aistudio_key
```

---

## 3-Minute Demo Script
1. **Home Breath Budget (`/`):** Switch persona to **Sunita (Delhi)** — show Aryan's colour-blind-safe Breath Ring vs WHO 24h (15 µg/m³) and optional Berkeley Earth cigarette analogy toggle.
2. **Impact Receipt:** Expand the top recommendation receipt — show `p10–p90` uncertainty range, EPA/WHO assumptions, confidence badge, and source links (*"This number came from our tested physics engine, not an LLM guess"*).
3. **Room Doctor (`/room-doctor`):** Slide room area up to `45 m²` — watch the purifier flag **Undersized**, click **Simulate DIY CR Box**, and show the **10,000+ potted plants myth-buster**.
4. **Two Ledgers (`/swaps`):** Show **Car to Metro** honestly separating *Mera Dose* vs *Shehar ka Kharcha*.
5. **Mohalla Circles (`/circles`) & School Mode (`/school`):** Show `k >= 5` privacy lock on the 3-family circle vs unlocked 18-family RWA dashboard, plus Ms. Kaur's `NO-GO` bilingual parent circular.
6. **Dadaji Voice + Hindi/Urdu RTL + Emergency (`/emergency`):** Switch to **Dadaji**, toggle **Large Text**, switch to **हिन्दी** / **اردو (RTL)**, click **Ask SaansSaathi**, and demo instant offline red-flag safety on *"seene mein dard"*.

---

## Repo Structure
```text
saanssaathi/
├── apps/web/                 # Next.js 15 PWA + 9 Zod-validated API routes + Playwright/axe E2E
├── packages/schemas/         # Shared Zod schemas + geohash-5 privacy enforcement
├── packages/engine/          # Pure TypeScript exposure, mass-balance, Monte-Carlo, swaps & school engine
├── packages/providers/       # Free Open-Meteo AQ/Weather/Geocoding + optional OpenAQ/FIRMS + LRU/Upstash cache
├── packages/orchestrator/    # @google/genai Interactions API + 6 read-only tools + safety & numeric validator
├── packages/storage/         # Local-first & optional Supabase Free Mohalla Circle store (k >= 5)
├── config/                   # Versioned scientific lookup tables with source citations
├── prompts/                  # Versioned prompt contracts + 6-language few-shots
├── evals/                    # 65-case automated LLM & guardrails eval runner + scorecard
└── docs/                     # PRD, THREAT_MODEL, A11Y_REPORT, ADRs
```
