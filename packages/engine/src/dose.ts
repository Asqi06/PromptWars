import type { ActivityLevel, AgeGroup, FamilyMember, MaskType } from '@saanssaathi/schemas';
import { BENCHMARKS, VENTILATION } from './config-loader.js';

export interface MemberBudgetResult {
  whoBudgetUg: number;
  sensitivityMultiplier: number;
  tier: 'standard' | 'sensitive' | 'high_risk';
  dailyBaselineVolumeM3: number;
}

export function getVentilationRate(ageGroup: AgeGroup, activity: ActivityLevel): number {
  return VENTILATION.ventilationRatesM3PerHour[ageGroup][activity];
}

export function getMaskEta(mask: MaskType): { min: number; mode: number; max: number } {
  return VENTILATION.maskEfficiencyEta[mask];
}

/**
 * Computes WHO AQG 2021 (15 ug/m3 24h) inhaled dose budget adjusted for vulnerability tier.
 */
export function computeMemberDailyBudget(member: FamilyMember): MemberBudgetResult {
  const vr = VENTILATION.ventilationRatesM3PerHour[member.ageGroup];
  // Baseline daily breathing volume: 8h sleep + 10h rest + 5h light + 1h moderate
  const dailyBaselineVolumeM3 = 8 * vr.sleep + 10 * vr.rest + 5 * vr.light + 1 * vr.moderate;

  const mults = BENCHMARKS.sensitivityMultipliers;
  let multiplier = mults.standard;
  let tier: 'standard' | 'sensitive' | 'high_risk' = 'standard';

  if (member.ageGroup === 'toddler' || member.ageGroup === 'child') {
    multiplier = Math.min(multiplier, mults.child);
    tier = 'sensitive';
  }
  if (member.ageGroup === 'elder') {
    multiplier = Math.min(multiplier, mults.elder);
    tier = 'sensitive';
  }
  if (member.sensitivity.pregnant) {
    multiplier = Math.min(multiplier, mults.pregnant);
    tier = 'high_risk';
  }
  if (member.sensitivity.asthma) {
    multiplier = Math.min(multiplier, mults.asthma);
    tier = 'high_risk';
  }
  if (member.sensitivity.copd) {
    multiplier = Math.min(multiplier, mults.copd);
    tier = 'high_risk';
  }

  const whoBudgetUg = Number(
    (BENCHMARKS.whoAqg2021.pm25_24h_ug_m3 * dailyBaselineVolumeM3 * multiplier).toFixed(2),
  );

  return {
    whoBudgetUg,
    sensitivityMultiplier: multiplier,
    tier,
    dailyBaselineVolumeM3: Number(dailyBaselineVolumeM3.toFixed(2)),
  };
}

/**
 * Core deterministic inhaled dose formula: Dose (ug) = C * VR * t * (1 - eta).
 */
export function computeSegmentDose(input: {
  pm25: number;
  ageGroup: AgeGroup;
  activity: ActivityLevel;
  hours: number;
  mask: MaskType;
  etaOverride?: number;
}): number {
  const safeC = Number.isFinite(input.pm25) ? Math.max(0, input.pm25) : 0;
  const safeT = Number.isFinite(input.hours) ? Math.max(0, input.hours) : 0;
  const vr = getVentilationRate(input.ageGroup, input.activity);
  const eta =
    input.etaOverride !== undefined
      ? Math.max(0, Math.min(0.99, input.etaOverride))
      : getMaskEta(input.mask).mode;

  return safeC * vr * safeT * (1 - eta);
}

export function classifyBudgetStatus(
  whoPercent: number,
): 'safe' | 'watch' | 'high' | 'severe' {
  if (whoPercent <= 100) return 'safe';
  if (whoPercent <= 200) return 'watch';
  if (whoPercent <= 400) return 'high';
  return 'severe';
}

export function computeCigaretteAnalogy(equivalent24hPm25: number): {
  cigarettesPerDay: number;
  disclaimer: string;
  source: string;
} {
  const safePm = Math.max(0, Number.isFinite(equivalent24hPm25) ? equivalent24hPm25 : 0);
  return {
    cigarettesPerDay: Number(
      (safePm / BENCHMARKS.cigaretteAnalogy.pm25PerCigarettePerDayUgM3).toFixed(1),
    ),
    disclaimer: BENCHMARKS.cigaretteAnalogy.label,
    source: BENCHMARKS.cigaretteAnalogy.source,
  };
}
