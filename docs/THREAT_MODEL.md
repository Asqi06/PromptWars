# SaansSaathi — Security Threat Model & OWASP Mapping

## 1. System Boundary & Data Minimization

- **Client PWA (`apps/web`):** Stores family profiles and room parameters locally in browser `localStorage` under a random anonymous ID (`anon-*`). **Never stores exact GPS** (only coarse precision-5 geohash, ~4.9 km × 4.9 km) and **never accepts free-text medical history** (strict Zod boolean sensitivity flags only: `asthma`, `copd`, `pregnant`).
- **API Layer (`apps/web/src/app/api/**`):** All 9 endpoints validate inputs with strict Zod schemas, enforce sliding-window per-IP rate limits (`middleware.ts`), and emit CSP, HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy` headers.
- **LLM Orchestrator (`packages/orchestrator`):** All 6 tools exposed to Gemini (`get_air_now`, `get_forecast`, `compute_exposure`, `simulate_room`, `find_swaps`, `get_circle_stats`) are **strictly read-only pure/query functions** — the LLM cannot write, mutate, or delete any state.
- **Community Storage (`packages/storage`):** Mohalla Circles strictly enforce **k-anonymity (`k >= 5`)** at both schema (`CircleStatsSchema`) and storage layers; circles with `< 5` participants return `suppressed: true, aggregates: null`. One-click **Delete My Data** removes local storage and server contributions.

## 2. OWASP Top 10 (Web) Coverage

| Risk                          | Mitigation in SaansSaathi                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| A01 Broken Access Control     | Read-only LLM tools; k-anonymity (`k >= 5`) on Circles; no cross-user profile endpoints    |
| A02 Cryptographic Failures    | Zero PII/GPS/credentials persisted; HTTPS/HSTS enforced on Vercel Hobby                    |
| A03 Injection                 | Strict Zod schemas at every API boundary; no SQL concatenation or shell exec               |
| A04 Insecure Design           | Deterministic physics engine separated from LLM; hard-coded pre-LLM medical red-flags      |
| A05 Security Misconfiguration | Strict CSP, HSTS, `nosniff`, `DENY` framing in `next.config.ts`; `.env` git-ignored        |
| A06 Vulnerable Components     | Locked `pnpm-lock.yaml`, minimal dependencies, `pnpm audit` in CI                          |
| A07 Auth Failures             | Privacy-first anonymous sessions; optional zero-PII circle participation                   |
| A08 Software & Data Integrity | Versioned `config/*.json` + `prompts/*.md` checked in git with citations                   |
| A09 Logging & Monitoring      | Sanitized error responses (no stack traces or secrets leaked to clients)                   |
| A10 SSRF                      | Fixed allow-listed upstream hosts (Open-Meteo, optional OpenAQ / NASA FIRMS) with timeouts |

## 3. OWASP Top 10 for LLM Applications Coverage

| LLM Risk                           | Mitigation & Verification                                                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM01 Prompt Injection             | Delimited `<USER_MESSAGE>` boundary, pre-LLM injection detector (`safety.ts`), 10/10 injection eval cases passing                                                             |
| LLM02 Insecure Output Handling     | Strict JSON `response_format` + Zod validation (`CopilotResponseSchema`), React escaped rendering (no `dangerouslySetInnerHTML`)                                              |
| LLM04 Model Denial of Service      | Per-IP AI rate limit (`20 req/min`), bounded max 4 tool rounds, `max_output_tokens: 900`, response caching & zero-LLM fallback                                                |
| LLM06 Sensitive Info Disclosure    | Only coarse geohash-5 + member age/boolean flags sent to Gemini; zero exact GPS or medical records                                                                            |
| LLM08 Excessive Agency             | Zero write/delete tools registered; `READ_ONLY_TOOL_NAMES` pinned by unit test                                                                                                |
| LLM09 Overreliance / Hallucination | Post-processing `validateNumericFaithfulness()` checks every number against tool outputs; single retry then deterministic fallback (0 escaped hallucinations in 65-case eval) |
| Medical Safety Boundary            | Hard-coded multilingual red-flag classifier (`en/hi/gu/bn/pa/ur` + Hinglish) runs _before_ LLM with 100% recall (15/15 evals)                                                 |
