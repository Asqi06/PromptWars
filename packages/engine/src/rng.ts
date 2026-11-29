import type { UncertaintyRange } from '@saanssaathi/schemas';

/**
 * Deterministic Mulberry32 PRNG so Monte-Carlo ranges are reproducible in tests and audits.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Triangular distribution sampler over [min, mode, max].
 */
export function sampleTriangular(
  rng: () => number,
  min: number,
  mode: number,
  max: number,
): number {
  if (max <= min) return min;
  const clampedMode = Math.max(min, Math.min(max, mode));
  const u = rng();
  const fc = (clampedMode - min) / (max - min);
  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (clampedMode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - clampedMode));
}

export function summarizePercentiles(values: number[]): UncertaintyRange {
  if (values.length === 0) {
    return { p10: 0, p50: 0, p90: 0 };
  }
  const sorted = values.map((v) => (Number.isFinite(v) ? v : 0)).sort((a, b) => a - b);

  const pick = (q: number): number => {
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
    return Number((sorted[idx] ?? 0).toFixed(2));
  };

  const p10 = pick(0.1);
  const p50 = Math.max(p10, pick(0.5));
  const p90 = Math.max(p50, pick(0.9));
  return { p10, p50, p90 };
}
