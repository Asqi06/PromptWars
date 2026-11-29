# ADR 001: Deterministic Physics Engine Over LLM Arithmetic

- **Status:** Accepted
- **Date:** 2026-11-26

## Context

Most AI air-quality assistants pass raw AQI values to an LLM and ask it to estimate health impact or savings. LLMs routinely hallucinate numbers, give false precision (single point estimates without uncertainty), and cannot be unit- or property-tested.

## Decision

1. Implement all exposure physics in a framework-free pure TypeScript package (`@saanssaathi/engine`):
   - Inhaled dose: `Dose (µg) = C × VR × t × (1 − η)` using EPA Exposure Factors Handbook lookup tables (`config/ventilation.json`).
   - Single-zone indoor mass-balance ODE solved via an unconditionally stable exponential integrator.
   - Reproducible 200-sample Monte-Carlo uncertainty engine (`p10`, `p50`, `p90`) running in `< 50 ms`.
2. Restrict the LLM (`@saanssaathi/orchestrator`) to orchestrating 6 read-only tools and formatting explanations in Class-6-level multilingual JSON.
3. Enforce a post-processing `validateNumericFaithfulness()` gate: any ungrounded number triggers one retry, followed by deterministic engine fallback.

## Consequences

- **Positive:** Zero numeric hallucinations, `97.2%` line / `100%` function coverage with `fast-check` mathematical invariants, auditable Impact Receipts, and full offline/no-API-key operation.
- **Tradeoff:** Adding new swap types or purifier models requires adding cited entries to `config/*.json` rather than relying on LLM world knowledge — a deliberate quality and auditability choice.
