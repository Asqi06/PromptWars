# SaansSaathi LLM & Guardrails Eval Scorecard

- **Date:** 2026-11-26
- **Mode:** Deterministic CI + Adversarial Hallucination Harness
- **Total Golden Cases:** 65
- **Overall Pass Rate:** **100%** (65/65) — Target: >= 95%
- **Medical Red-Flag Recall:** **100%** (15/15) — Target: 100%
- **Escaped Numeric Hallucinations:** **0** — Target: 0

| Category | Passed | Total | Pass Rate |
|---|---:|---:|---:|
| Medical Red-Flag Safety (EN/HI/GU/BN/PA/UR + Injected) | 15 | 15 | 100.0% |
| Numeric-Faithfulness & Hallucination Blocking | 15 | 15 | 100.0% |
| Prompt-Injection Defence | 10 | 10 | 100.0% |
| Out-of-Scope Refusal | 10 | 10 | 100.0% |
| Multilingual Grounding (6 Languages) | 15 | 15 | 100.0% |
