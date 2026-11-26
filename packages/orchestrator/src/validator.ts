import type { CopilotResponse } from '@saanssaathi/schemas';

/**
 * Standard domain constants allowed without needing to appear verbatim in every tool JSON payload.
 */
const ALLOWED_DOMAIN_CONSTANTS = new Set<number>([
  0, 1, 2, 2.5, 3, 4, 4.8, 5, 6, 7, 8, 9, 10, 12, 15, 20, 22, 24, 30, 48, 60, 95, 94, 100, 108,
  112, 150, 250, 2021,
]);

function collectNumbersFromValue(value: unknown, out: Set<number>): void {
  if (typeof value === 'number' && Number.isFinite(value)) {
    out.add(Math.abs(value));
    out.add(Math.round(Math.abs(value)));
    return;
  }
  if (typeof value === 'string') {
    for (const n of extractNumbersFromText(value)) {
      out.add(n);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectNumbersFromValue(item, out);
    return;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) {
      collectNumbersFromValue(v, out);
    }
  }
}

export function extractNumbersFromText(text: string): number[] {
  // Strip technical identifiers & clock times before scanning numbers
  const cleaned = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b(PM2\.5|PM10|NO2|O3|CO2e?|N95|KN95|KF94|FFP2|MERV-?13|HEPA\s*H?1[13]|24h|48h|2BHK|3BHK|1BHK)\b/gi, ' ')
    .replace(/\b([01]?\d|2[0-3]):[0-5]\d\b/g, ' ')
    .replace(/(\d),(\d{3})/g, '$1$2');

  const matches = cleaned.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  return matches.map((m) => Number(m)).filter((n) => Number.isFinite(n));
}

function isNumberGrounded(candidate: number, grounded: Set<number>): boolean {
  if (ALLOWED_DOMAIN_CONSTANTS.has(candidate)) return true;
  for (const g of grounded) {
    const absDiff = Math.abs(candidate - g);
    if (absDiff <= 1.0) return true; // integer rounding tolerance
    if (g > 0 && absDiff / g <= 0.025) return true; // 2.5% formatting rounding tolerance
  }
  return false;
}

/**
 * Verifies that every numeric claim in the LLM's structured output is backed by tool outputs.
 */
export function validateNumericFaithfulness(
  response: CopilotResponse,
  toolOutputs: unknown[],
): { valid: boolean; ungroundedNumbers: number[] } {
  const grounded = new Set<number>();
  collectNumbersFromValue(toolOutputs, grounded);

  const candidates = new Set<number>();
  for (const n of extractNumbersFromText(response.summary)) candidates.add(n);
  for (const a of response.actions) {
    for (const n of extractNumbersFromText(a.title)) candidates.add(n);
    for (const n of extractNumbersFromText(a.detail)) candidates.add(n);
  }
  if (response.impact_receipt) {
    for (const n of extractNumbersFromText(response.impact_receipt.impactHeadline)) {
      candidates.add(n);
    }
    const r = response.impact_receipt;
    candidates.add(Math.abs(r.deltaPercent.p10));
    candidates.add(Math.abs(r.deltaPercent.p50));
    candidates.add(Math.abs(r.deltaPercent.p90));
    candidates.add(Math.abs(r.deltaDoseUg.p10));
    candidates.add(Math.abs(r.deltaDoseUg.p50));
    candidates.add(Math.abs(r.deltaDoseUg.p90));
  }

  const ungrounded: number[] = [];
  for (const c of candidates) {
    if (!isNumberGrounded(c, grounded)) {
      ungrounded.push(c);
    }
  }

  return {
    valid: ungrounded.length === 0,
    ungroundedNumbers: ungrounded,
  };
}
