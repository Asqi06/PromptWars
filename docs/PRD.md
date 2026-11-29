# SaansSaathi — Family & Community Air Copilot

**PRD v1.0 (100% Free Stack Edition)** | PromptWars Hackathon | 26 Nov 2026  
**Tagline:** _Aapki hawa, aapka hisaab._

---

## 1. TL;DR

SaansSaathi is a GenAI air-copilot that computes a daily **Breath Budget** for every family member. Rather than just displaying AQI, it quantifies how every choice (school walk timing, window opening, stove vs induction, car vs metro) affects a child's lungs and the city's air — with numbers, uncertainty ranges, assumptions, and sources in the user's own language.

**Winning thesis:**

- **Numbers are never invented by the LLM.** A deterministic, unit- and property-tested physics engine computes inhaled dose and indoor air mass-balance.
- **The LLM orchestrates and explains:** understands user context (tool calling), personalises plans, and renders an **Impact Receipt** in accessible, Class-6-level language.
- **Result:** zero hallucination on numbers, fully testable, auditable, 100% free stack ($0, zero credit card).

---

## 2. Problem & Benchmark

Severe winter smog across North India and the Indo-Gangetic belt (Delhi-NCR, Lucknow, Patna, Kolkata, Lahore, Dhaka) leaves 6 gaps:

1. AQI is not actionable.
2. Advice is generic and ignores indoor pollution (cooking, incense, leaky windows).
3. Invisible impact prevents habit formation.
4. Sustainable alternatives are not personalised.
5. No community-level coordination (Mohalla, RWA, schools).
6. Barriers: language, literacy, low bandwidth, elderly/children needs.

**Health Benchmark:** WHO Air Quality Guidelines (2021) — PM2.5 24-hour guideline = **15 µg/m³**, annual guideline = **5 µg/m³**.

---

## 3. Personas

| Persona                     | Context                                             | Primary Need                                                   |
| --------------------------- | --------------------------------------------------- | -------------------------------------------------------------- |
| Sunita (34), mother         | 2 children (1 asthmatic), shared flat, no induction | Safest morning school commute time and route                   |
| Dadaji (72)                 | COPD, home alone daytime                            | Voice-first, large font, simple steps, emergency red-flag rule |
| Rakesh (RWA secretary)      | 400-flat society, leaf burning in parking           | Society-level action plan and proof of impact                  |
| Ms. Kaur (school principal) | 1,200 students, outdoor sports                      | Clear Go / Modify / No-go decision for outdoor recess/sports   |

---

## 4. Problem Statement Alignment Matrix

| Requirement                        | Feature                                                                               | Demo Proof                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Low-emission daily routines        | Smog Day Planner (hour-by-hour) + Swap Engine                                         | Tomorrow's plan with dose saved range                |
| Indoor air quality hacks           | Room Doctor (CADR sizing, DIY Corsi-Rosenthal box, ventilation windows, cooking tips) | Change room size → live indoor PM2.5 curve updates   |
| Sustainable alternatives           | Swap Engine (transport, cooking, heating, waste) with Two Ledgers                     | Every swap shows _Mera Dose_ and _Shehar ka Kharcha_ |
| Tailored to location & lifestyle   | Hyperlocal Open-Meteo data + family profile + routine                                 | New location/profile → new plan                      |
| Directly explain impact of choices | Impact Receipt on every recommendation                                                | Number + p10–p90 range + assumptions + sources       |
| Families and communities           | Mohalla Circles                                                                       | Combined k-anonymous circle impact dashboard         |

---

## 5. Features

### P0 (MVP — Must Ship)

- **5.1 Breath Budget (Home):** Daily ring per family member showing expected PM2.5 inhaled dose vs WHO-based daily budget. Sensitivity tiers for child, elder, asthma, pregnancy. Always colour-blind safe (icon + text + colour).
- **5.2 Impact Receipt (Signature):** Attached to every recommendation: what changed, impact with p10–p90 range, assumptions list (ventilation rate, mask fit, ACH, source), confidence (`High` / `Medium` / `Low`), source links (WHO, CPCB, EPA, peer-reviewed), and medical disclaimer.
- **5.3 Smog Day Planner:** 24–48h hour-by-hour plan driven by Open-Meteo PM2.5, wind speed, and boundary layer height + family routine (school, office, cooking). Highlights best window-opening and outdoor windows.
- **5.4 Room Doctor:** Inputs: room dimensions/volume, purifier model (or none), cooking fuel, window leakiness (ACH), incense/coil usage. Outputs: time-stepped indoor PM2.5 mass-balance curve, purifier CADR adequacy check, DIY Corsi-Rosenthal box cost & CADR estimate, cooking/incense spike hacks, N95 fit & child mask guide, and indoor-plants myth-buster with explicit math.
- **5.5 Swap Engine + Two Ledgers:** Transport, cooking, heating, and waste swaps showing both **Mera Dose** (personal PM2.5 dose delta) and **Shehar ka Kharcha** (PM2.5, NOx, CO2e grams avoided). Explicitly honest when personal dose change is negligible while community benefit is large.
- **5.6 Smog Emergency Mode:** One-screen checklist triggered above severe forecast thresholds. Hard-coded symptom red-flag classifier (chest pain, shortness of breath, blue lips, wheezing — EN + HI + regional keywords) runs _before_ the LLM and directs immediately to emergency/doctor with zero diagnosis.
- **5.7 Multilingual + Voice:** Hindi, English, Gujarati, Bengali, Punjabi, Urdu (including RTL layout for Urdu). Voice input/output via free browser Web Speech API (`SpeechRecognition` + `speechSynthesis`), plus large-text & high-contrast toggles.

### P1 (Differentiators — Included in Free MVP Build)

- **5.8 Mohalla Circles:** QR/invite-link groups for societies/schools/mohallas. Aggregated anonymous impact (total PM2.5 grams avoided, children's combined dose saved). Strict **k-anonymity (`k >= 5`)**; no individual leaderboards.
- **5.9 Photo Room Scan (Gemini Vision):** Upload/capture a room or kitchen photo to identify windows, chimney/exhaust, stove type, purifier, or dampness and auto-fill Room Doctor inputs.
- **5.10 School Air Mode:** Principal view giving Go / Modify / No-go for outdoor sports/assembly with auto-generated parent notification text (EN + HI).
- **5.11 Evening-Before Nudge:** PWA client-side notification preview/trigger when next-day forecast crosses severe threshold.

### P2 (Roadmap Only — Not Built)

WhatsApp bot, OSRM low-exposure routing, RWA monthly PDF report, PurpleAir community sensor ingestion.

---

## 6. Exposure Engine Specification (Deterministic, Pure TS)

- **6.1 Inhaled Dose:** `Dose (µg) = C × VR × t × (1 − η)` where `C` is microenvironment PM2.5 (µg/m³), `VR` is ventilation rate (m³/h) from `config/ventilation.json` (EPA Exposure Factors Handbook), `t` is hours, `η` is mask/filter efficiency.
- **6.2 Indoor Single-Zone Mass Balance:** `dC_in/dt = P·a·C_out + S/V − (a + k + CADR/V)·C_in` (penetration `P`, air changes/hr `a`, indoor emission rate `S` µg/h, volume `V` m³, deposition `k` h⁻¹, purifier `CADR` m³/h). Outputs both analytical steady-state and time-stepped 24h curve.
- **6.3 Uncertainty (Monte-Carlo):** Seedable 200-sample Monte-Carlo over uncertain parameters (`a`, `η`, `S`, `P`) running in `< 50 ms`, reporting `p10`, `p50`, `p90`.
- **6.4 Communication Analogy:** Default shows `% of WHO 24h guideline` (15 µg/m³). Optional clearly-labelled toggle for Berkeley Earth rough analogy (`~22 µg/m³ PM2.5 ≈ 1 cigarette/day`, explicitly marked as communication analogy, not a medical claim).
- **6.5 Versioned Configs:** `config/emission-factors.json`, `config/ventilation.json`, `config/purifiers.json` — every number paired with source citation; zero hardcoded magic constants in engine code.
- **6.6 Health Claim Boundary:** Only dose, `% of WHO guideline`, and qualitative risk tier. Never disease probabilities or medical diagnoses.

---

## 7. GenAI & Guardrails Architecture

- **SDK & Models:** `@google/genai` (>= 3.5.0) Interactions API on **Google AI Studio Free Tier** using `gemini-4-hydrogen` (primary) / `gemini-3.5-flash-lite` (fast/vision), behind an `LlmProvider` abstraction layer.
- **Tool Calling (Read-Only Pure Tools):** `get_air_now(geohash)`, `get_forecast(geohash, hours)`, `compute_exposure(profile, plan)`, `simulate_room(roomProfile, schedule)`, `find_swaps(profile, goals)`, `get_circle_stats(circleId)`.
- **Strict Grounding & Validator:** Structured JSON output via `response_format` (`application/json` + JSON Schema), validated with Zod + a **numeric-faithfulness validator** verifying every number in the LLM output matches tool outputs (within tolerance); mismatch triggers one retry, then deterministic templated fallback.
- **Prompt Contracts:** Versioned files in `/prompts/` with input/output contract, changelog, Class-6 reading level, and multilingual few-shots.
- **Guardrails:** Delimited user/tool roles against prompt injection, rule-first medical red-flag classifier, out-of-scope refusal, non-alarmist tone.
- **Evals:** 60+ golden test cases in `evals/` covering numeric faithfulness, red-flag 100% recall, prompt-injection defence, language matching, and out-of-scope refusals.

---

## 8. 100% Free Tech Stack (Zero Credit Card)

- **Monorepo:** pnpm workspaces + TypeScript strict
- **Web + API:** Next.js (App Router) + Tailwind CSS + Radix UI + Recharts + Serwist PWA
- **Hosting:** Vercel Hobby Free Tier (zero credit card) + Vercel Environment Variables
- **Storage & Cache:** Local-first (IndexedDB / localStorage + JSON/SQLite file adapter in dev) behind `StorageAdapter` + `CacheAdapter` interfaces, with optional zero-card **Supabase Free** and **Upstash Redis Free** adapters
- **Data Sources:** Open-Meteo Air Quality, Weather Forecast, and Geocoding APIs (100% free, no API key), optional OpenAQ & NASA FIRMS free keys
- **Voice:** Browser-native Web Speech API (free)
- **Testing & CI:** Vitest, fast-check, Playwright, axe-core, gitleaks, GitHub Actions (free on public repo)

---

## 9. Security, Privacy, Accessibility & Efficiency Targets

- **Privacy:** Coarse geohash-5 (~5 km) only; zero exact GPS storage; anonymous local session default; coarse boolean sensitivity flags only (no medical free-text); delete-my-data button; k-anonymity (`k >= 5`) on Circles.
- **Security:** Zod validation at all boundaries, CSP/HSTS/security headers, rate limiting, OWASP Top 10 + OWASP LLM Top 10 mapping in `docs/THREAT_MODEL.md`, read-only LLM tools, gitleaks + `npm audit`.
- **Accessibility (WCAG 2.2 AA):** Semantic HTML, keyboard nav, visible focus, colour-blind safe status badges (colour + icon + text), data-table alternative for every chart, live regions, 44px+ tap targets, large text + high contrast + `prefers-reduced-motion`, Urdu RTL, zero critical/serious axe-core violations.
- **Performance:** Exposure Engine + 200-sample Monte-Carlo `< 50 ms`; initial JS `< 150 KB` gzip target; cache hit rate `> 80%`; graceful degradation when offline or without API keys.
