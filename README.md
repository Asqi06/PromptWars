# SaansSaathi — Family & Community Air Copilot

> **Aapki hawa, aapka hisaab.**  
> _We don't let AI guess the numbers. Every advice comes with a receipt._

**PromptWars Hackathon | 100% Free Stack ($0, Zero Credit Card)**

[![Engine Coverage](https://img.shields.io/badge/engine_coverage-98.75%25-0F6B5E)](#testing--eval-evidence)
[![LLM Evals](<https://img.shields.io/badge/evals-65%2F65_(100%25)-0F6B5E>)](./evals/SCORECARD.md)
[![Red-Flag Recall](https://img.shields.io/badge/red--flag_recall-100%25-0F6B5E)](./evals/SCORECARD.md)
[![WCAG 2.2 AA](https://img.shields.io/badge/WCAG_2.2_AA-0_axe_violations-0F6B5E)](./docs/A11Y_REPORT.md)
[![Tech Stack](https://img.shields.io/badge/stack-100%25_free_%240-0F6B5E)](#100-free-tech-stack)

---

## Winning Thesis

Most air-quality apps build an AQI dashboard + chatbot that hallucinates health numbers. **SaansSaathi** separates **deterministic exposure physics** from **explainable GenAI**:

1. **Deterministic Exposure Physics Engine (`packages/engine`):** Computes 24-hour inhaled PM2.5 dose (`Dose = C × VR × t × (1 − η)`), single-zone indoor mass-balance (`dC_in/dt`), and 200-sample Monte-Carlo uncertainty (`p10`–`p90` in `< 50 ms`) benchmarked against the **WHO 2021 24-hour guideline (15 µg/m³)**.
2. **Explainable GenAI Orchestrator (`packages/orchestrator`):** Uses the official `@google/genai` Interactions API (`gemini-4-hydrogen` / `gemini-3.5-flash-lite` with automatic model fallback) for **multi-turn structured tool-calling** across **6 read-only tools** and **multimodal Photo Room Scan** — backed by pre-LLM multilingual medical red-flag rules and a **post-generation numeric grounding verifier** that audits every number against tool outputs.
3. **Impact Receipt on Every Recommendation:** Exact `%` dose saved, `p10–p90` uncertainty range, EPA/WHO physics assumptions, confidence tier, cited links, and non-diagnostic disclaimer — visible on every card and AI response.

---

## System Architecture

```mermaid
flowchart LR
  User["Family / Elder / Principal<br/>(6 Languages + Urdu RTL + Voice)"] --> Web["Next.js 15 PWA<br/>/, /dashboard, /room-doctor, /circles, /emergency"]
  Web --> Guard["Pre-LLM Safety Gate<br/>(Hard-Coded Red-Flag & Injection Rules)"]
  Guard -->|Emergency Symptom| RedFlag["Instant 108/112 Alert<br/>(Zero LLM Latency)"]
  Guard -->|Safe Query| Gemini["Google Gemini API<br/>(@google/genai Interactions + Vision)"]
  Gemini <--> Tools["6 Read-Only Physics Tools<br/>get_air_now · get_forecast · compute_exposure<br/>simulate_room · find_swaps · get_circle_stats"]
  Tools --> Engine["@saanssaathi/engine<br/>Inhaled Dose + Indoor Mass-Balance<br/>+ 200-Sample Monte Carlo (<50ms)"]
  Tools --> Air["@saanssaathi/providers<br/>Open-Meteo (Free) + OpenAQ + NASA FIRMS"]
  Gemini --> Verifier["Numeric Grounding Verifier<br/>(Rejects Ungrounded Numbers -> Fallback)"]
  Verifier --> Receipt["Verified Response + Tool Trace<br/>+ Expandable Impact Receipt"]
```

---

## Problem Statement Alignment Matrix

| Requirement                        | SaansSaathi Feature                                                   | Live Route & Proof                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Low-emission daily routines        | **Live Breath Budget + 48h Tomorrow Nudge + Smog Day Planner**        | `/dashboard` — tick daily actions and watch inhaled PM2.5 drop live, plus Today vs. Tomorrow 48h outlook & WhatsApp/PDF share              |
| Indoor air quality hacks           | **Room Doctor + Gemini Photo Room Scan**                              | `/room-doctor` — live `<50ms` mass-balance curve, CADR sizing, ₹3,500 DIY Corsi-Rosenthal box, 10,000+ plants myth-buster, photo scan      |
| Sustainable alternatives           | **Swap Engine with Two Ledgers**                                      | `/room-doctor` (Better Daily Habits tab) — separate _Mera Dose_ vs _Shehar ka Kharcha_ with explicit honesty callouts                      |
| Tailored to location & lifestyle   | **Live City Switcher + Real Family Editor + Geohash-5 Privacy**       | `/` & `/dashboard` — live Open-Meteo + OpenAQ across North India cities, custom family members/asthma/elder tiers, zero GPS stored         |
| Directly explain impact of choices | **Live Impact Receipt + Visible AI Tool-Call Trace**                  | `/` & `/dashboard` — live city-specific receipt preview, expandable receipts on every tip, and visible Gemini tool-call & grounding badges |
| Families and communities           | **Mohalla Circles (`k ≥ 5`) & School Air Mode**                       | `/circles` — privacy-locked RWA circles with WhatsApp bulletins + Principal `GO/MODIFY/NO-GO` verdict & Gemini 6-language parent circulars |
| Inclusive & elder-safe UX          | **Elder-Friendly 4-Tab Layout, 6 Languages, Voice & Red-Flag Safety** | `/emergency` & global bar — `A+` large text, High Contrast, Web Speech STT/TTS, Urdu RTL, 1-tap offline symptom chips & 108/112 buttons    |

---

## API Surface (`apps/web/src/app/api`)

| Endpoint                                | Method       | Purpose                                                                                                                   |
| --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `/api/health`                           | `GET`        | Live runtime & provider readiness check (`openMeteo`, `openAqConfigured`, `geminiConfigured`, cache stats)                |
| `/api/air`                              | `GET`        | Live PM2.5, wind, temperature, boundary-layer forecast (Open-Meteo + OpenAQ + NASA FIRMS) by coarse geohash-5             |
| `/api/plan`                             | `POST`       | Runs 48h forecast + 200-sample Monte-Carlo Breath Budget + Smog Day Plan with Impact Receipts                             |
| `/api/copilot`                          | `POST`       | Multi-turn Gemini tool-calling copilot with pre-LLM red-flag gate, numeric grounding verifier, and deterministic fallback |
| `/api/room`                             | `POST`       | Deterministic single-zone indoor mass-balance Room Doctor simulation + DIY CR-box + plant myth-buster                     |
| `/api/room/scan`                        | `POST`       | Multimodal Gemini Vision room/kitchen photo analyzer that auto-fills Room Doctor inputs                                   |
| `/api/swaps`                            | `POST`       | Two-Ledger Swap Engine (_Mera Dose_ vs _Shehar ka Kharcha_)                                                               |
| `/api/circles`                          | `GET / POST` | Privacy-preserving Mohalla Circles (`k ≥ 5` aggregation, invite codes, opt-in anonymous contributions)                    |
| `/api/school`                           | `POST`       | School Air Mode (`GO / MODIFY / NO_GO` + bilingual parent notices + Impact Receipt)                                       |
| `/api/geocode` & `/api/reverse-geocode` | `GET`        | Free Open-Meteo city search & coarse geohash-5 rounding (never stores exact coordinates)                                  |

---

## 100% Free Tech Stack (Zero Credit Card)

- **Monorepo & Web PWA:** pnpm workspaces, strict TypeScript, ESLint 9, Prettier, Next.js 15 (App Router), Tailwind CSS, Recharts, offline Service Worker + Web App Manifest
- **Hosting:** Vercel Hobby Free Tier (`apps/web`)
- **Air / Weather / Geocoding Data:** Open-Meteo Air Quality, Weather Forecast (`boundary_layer_height`, `wind_speed_10m`), and Geocoding APIs — **100% free, zero API key** (enriched by optional free **OpenAQ** ground stations & **NASA FIRMS** fire hotspots, with labelled `"estimated"` outage fallback)
- **GenAI:** Google AI Studio Free Tier (`@google/genai` Interactions API + Vision) with automatic model fallback and deterministic zero-hallucination physics fallback
- **Voice:** Browser-native **Web Speech API** (STT + TTS across `en-IN`, `hi-IN`, `gu-IN`, `bn-IN`, `pa-IN`, `ur-IN`)
- **Storage & Cache:** Local-first `localStorage` + JSON store + in-memory LRU cache, with pluggable optional **Supabase Free** and **Upstash Redis Free** adapters

---

## Testing, Eval & Performance Evidence

| Gate                                                              | Command                                           | Verified Result                                                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Schemas, Providers, Orchestrator, Storage, Web Unit + Integration | `pnpm test`                                       | **68 / 68 passed** (100% of API routes + security middleware covered)                                                   |
| Static Analysis & Formatting                                      | `pnpm lint && pnpm format:check`                  | **0 ESLint 9 errors, 0 warnings**, 100% Prettier formatted                                                              |
| Exposure Engine Coverage (`fast-check` + 5 Golden Scenarios)      | `pnpm --filter @saanssaathi/engine test:coverage` | **98.75% lines / 100% functions**, 200-sample MC `< 50 ms`                                                              |
| LLM & Guardrails Eval Harness (65 Golden Cases)                   | `pnpm eval`                                       | **65 / 65 (100%)**, **100% red-flag recall**, **0 escaped hallucinations** ([SCORECARD.md](./evals/SCORECARD.md))       |
| E2E + WCAG 2.2 AA Accessibility (`@axe-core/playwright`)          | `pnpm --filter @saanssaathi/web test:e2e`         | **10 / 10 passed**, **0 critical/serious axe violations across all 8 routes** ([A11Y_REPORT.md](./docs/A11Y_REPORT.md)) |
| Security & Threat Model                                           | [docs/THREAT_MODEL.md](./docs/THREAT_MODEL.md)    | Strict prod CSP (no `unsafe-eval`), COOP/CORP, image magic-byte validation, HTTP 413 payload cap & rate limiting        |

---

## Quick Start (Zero Keys Required)

```bash
pnpm install
pnpm test
pnpm eval
pnpm dev
```

Open `http://localhost:3000`. Everything works out of the box with **zero API keys**.

To enable live Gemini responses, Photo Room Scan, and OpenAQ ground-station enrichment on free tiers, copy `.env.example` to `.env.local` (or set in Vercel):

```bash
GEMINI_API_KEY=your_free_aistudio_key
OPENAQ_API_KEY=your_free_openaq_key
```

---

## 2-Minute Judge Walkthrough

1. **Live Landing Page (`/`):** Switch cities (`New Delhi` → `Lucknow` → `Mumbai`) — both the live Open-Meteo/OpenAQ PM2.5 meter and the physics-calculated **Impact Receipt** recalculate immediately. Try the hero **Ask AI** bar.
2. **Interactive Dashboard (`/dashboard`):** Tick protective steps and watch Aryan’s 24h inhaled PM2.5 drop live against WHO 2021 (`15 µg/m³`). Ask a follow-up in the inline **Gemini Tool-Calling Copilot** to inspect the live tool trace (`get_forecast → compute_exposure`) and **Numeric Grounding ✓** badge, then check the **48h Evening-Before Nudge** and **Share Brief** WhatsApp/PDF export.
3. **Room Doctor & Two Ledgers (`/room-doctor`):** Click `Large Hall`, simulate a **₹3,500 DIY Corsi-Rosenthal box**, check the **houseplant myth-buster**, scan a room photo via **Gemini Vision**, and switch to **Better Daily Habits** to see honest _Mera Dose_ vs _Shehar ka Kharcha_ ledgers.
4. **Mohalla Circles & School Air Mode (`/circles`):** Inspect `k ≥ 5` privacy lock vs. unlocked RWA circle + **WhatsApp Bulletin**, then switch to **School Sports Check** for `GO / MODIFY / NO-GO` + **Gemini 6-Language Parent Circular Generator**.
5. **Elder Mode & Safety (`/emergency`):** Switch to **हिन्दी** or **اردو (RTL)**, toggle `A+` Large Text, and tap a 1-tap symptom chip to verify instant deterministic emergency guidance (`108 / 112`) with zero LLM latency.

---

## Repo Structure

```text
saanssaathi/
├── apps/web/                 # Next.js 15 PWA + 10 Zod-validated API routes + Playwright/axe E2E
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
