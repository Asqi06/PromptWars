# ADR 002: 100% Free Zero-Credit-Card Stack & Privacy-First Architecture

- **Status:** Accepted
- **Date:** 2026-11-26

## Context

Hackathon deployments and community public-health tools fail to sustain if they depend on credit-card-gated cloud resources (Cloud Run, Cloud Memorystore, paid LLM tiers, paid maps/weather APIs) or collect sensitive family health/GPS data.

## Decision

1. **Zero-cost stack:** Next.js App Router PWA on Vercel Hobby Free Tier, Open-Meteo Air Quality + Weather + Geocoding APIs (zero API key), Google AI Studio Free Tier (`@google/genai` Interactions API with `gemini-4-hydrogen` / `gemini-3.5-flash-lite`) + zero-key deterministic fallback, browser-native Web Speech API, and local-first storage with optional free Upstash Redis and Supabase Free adapters.
2. **Privacy by construction:**
   - Location is quantized immediately to coarse precision-5 geohash (`~5 km`), enforced by strict Zod schemas.
   - Health sensitivity uses only coarse boolean flags (`asthma`, `copd`, `pregnant`) with zero medical free-text.
   - Mohalla Circles enforce `k >= 5` anonymity before exposing any aggregate statistics.

## Consequences

- Anyone can clone, test, run, and deploy SaansSaathi at **$0 cost with zero credit card**.
- Graceful degradation guarantees the app remains useful during upstream API outages, rate limits, or offline mobile conditions.
