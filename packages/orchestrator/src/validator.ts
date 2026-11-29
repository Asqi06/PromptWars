import type { CopilotResponse } from '@saanssaathi/schemas';

/**
 * Standard domain constants allowed without needing to appear verbatim in every tool JSON payload.
 */
const ALLOWED_DOMAIN_CONSTANTS = new Set<number>([
  0, 1, 2, 2.5, 3, 4, 4.8, 5, 6, 7, 8, 9, 10, 12, 15, 20, 22, 24, 30, 48, 60, 95, 94, 100, 108, 112,
  150, 250, 2021,
]);

/**
 * Normalizes Devanagari, Bengali, Gujarati, Gurmukhi, and Arabic-Indic/Urdu numerals to ASCII 0-9.
 */
export function normalizeUnicodeDigits(text: string): string {
  const ranges: Array<[number, number]> = [
    [0x0966, 0x096f], // Devanagari
    [0x09e6, 0x09ef], // Bengali
    [0x0ae6, 0x0aef], // Gujarati
    [0x0a66, 0x0a6f], // Gurmukhi
    [0x0660, 0x0669], // Arabic-Indic
    [0x06f0, 0x06f9], // Extended Arabic-Indic (Urdu)
  ];
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    let replaced = false;
    for (const [start, end] of ranges) {
      if (code >= start && code <= end) {
        out += String(code - start);
        replaced = true;
        break;
      }
    }
    if (!replaced) out += text[i];
  }
  return out;
}

function collectNumbersFromValue(value: unknown, out: Set<number>): void {
  if (typeof value === 'number' && Number.isFinite(value)) {
    out.add(Math.abs(value));
    if (Math.abs(value) >= 2) {
      out.add(Math.round(Math.abs(value)));
    }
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
  const normalized = normalizeUnicodeDigits(text);
  // Strip technical identifiers & clock times before scanning numbers
  const cleaned = normalized
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(
      /\b(PM2\.5|PM10|NO2|O3|CO2e?|N95|KN95|KF94|FFP2|MERV-?13|HEPA\s*H?1[13]|24h|48h|2BHK|3BHK|1BHK)\b/gi,
      ' ',
    )
    .replace(/\b([01]?\d|2[0-3]):[0-5]\d\b/g, ' ')
    .replace(/(\d),(\d{3})/g, '$1$2');

  const matches = cleaned.match(/\d+(?:\.\d+)?/g) ?? [];
  return matches.map((m) => Number(m)).filter((n) => Number.isFinite(n));
}

function isNumberGrounded(candidate: number, grounded: Set<number>): boolean {
  if (ALLOWED_DOMAIN_CONSTANTS.has(candidate)) return true;
  for (const g of grounded) {
    const absDiff = Math.abs(candidate - g);
    if (g >= 2 && Number.isInteger(candidate) && absDiff <= 0.51) return true;
    if (g > 0 && absDiff / g <= 0.025) return true; // 2.5% formatting rounding tolerance
    if (g === 0 && absDiff < 0.01) return true;
  }
  return false;
}

/**
 * Verifies that every numeric claim in the LLM's structured output (including regional digits and receipt text)
 * is backed by tool outputs.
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
    if (a.timeWindow) {
      for (const n of extractNumbersFromText(a.timeWindow)) candidates.add(n);
    }
  }
  if (response.impact_receipt) {
    const r = response.impact_receipt;
    for (const n of extractNumbersFromText(r.impactHeadline)) candidates.add(n);
    for (const n of extractNumbersFromText(r.whatChanged)) candidates.add(n);
    for (const item of r.assumptions) {
      for (const n of extractNumbersFromText(item)) candidates.add(n);
    }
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
