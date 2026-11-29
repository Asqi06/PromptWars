import type {
  ActivityLevel,
  AirForecast,
  FamilyMember,
  FamilyProfile,
  MaskType,
  RoomProfile,
  UncertaintyRange,
} from '@saanssaathi/schemas';
import { BENCHMARKS, VENTILATION } from './config-loader.js';
import {
  classifyBudgetStatus,
  computeCigaretteAnalogy,
  computeMemberDailyBudget,
  computeSegmentDose,
  getMaskEta,
} from './dose.js';
import { buildIndoorSourceSchedule, simulateIndoorMassBalance } from './mass-balance.js';
import { createRng, sampleTriangular, summarizePercentiles } from './rng.js';

export interface MemberExposureResult {
  memberId: string;
  name: string;
  ageGroup: FamilyMember['ageGroup'];
  budgetTier: 'standard' | 'sensitive' | 'high_risk';
  whoBudgetUg: number;
  doseUg: UncertaintyRange;
  whoPercent: UncertaintyRange;
  whoPercentP50: number;
  status: 'safe' | 'watch' | 'high' | 'severe';
  equivalent24hPm25: number;
  cigaretteAnalogy?: {
    cigarettesPerDay: number;
    disclaimer: string;
    source: string;
  };
}

export interface ExposureSummary {
  geohash5: string;
  samples: number;
  outdoorMeanPm25: number;
  indoorMeanPm25: number;
  members: MemberExposureResult[];
  whoGuideline24hUgM3: number;
  disclaimer: string;
}

interface HourlyContext {
  environment: 'indoor' | 'outdoor' | 'commute';
  activity: ActivityLevel;
  mask: MaskType;
}

function build24hContexts(profile: FamilyProfile, member: FamilyMember): HourlyContext[] {
  const contexts: HourlyContext[] = Array.from({ length: 24 }, (_, hour) => ({
    environment: 'indoor',
    activity: hour < 6 || hour >= 22 ? 'sleep' : 'rest',
    mask: 'none',
  }));

  for (const slot of profile.routine) {
    for (let h = slot.startHour; h < Math.min(24, slot.endHour); h++) {
      contexts[h] = {
        environment: slot.environment,
        activity: slot.activity,
        mask: slot.mask === 'none' ? member.defaultMask : slot.mask,
      };
    }
  }
  return contexts;
}

export function computeSingleMemberDayDose(
  member: FamilyMember,
  contexts: HourlyContext[],
  outdoor24: number[],
  indoor24: number[],
  etaMap?: Partial<Record<MaskType, number>>,
): number {
  let total = 0;
  for (let h = 0; h < 24; h++) {
    const ctx = contexts[h]!;
    const outC = outdoor24[h] ?? outdoor24[0] ?? 0;
    const inC = indoor24[h] ?? indoor24[0] ?? 0;
    const concentration =
      ctx.environment === 'outdoor' ? outC : ctx.environment === 'commute' ? outC * 1.15 : inC;
    total += computeSegmentDose({
      pm25: concentration,
      ageGroup: member.ageGroup,
      activity: ctx.activity,
      hours: 1,
      mask: ctx.mask,
      etaOverride: etaMap?.[ctx.mask],
    });
  }
  return total;
}

/**
 * 200-sample Monte-Carlo uncertainty engine over ACH, penetration P, indoor source strength S, and mask fit eta.
 * Runs in < 50 ms on pure JS.
 */
export function computeExposureWithUncertainty(
  profile: FamilyProfile,
  forecast: AirForecast,
  room: RoomProfile,
  opts?: { samples?: number; seed?: number; includeCigaretteAnalogy?: boolean },
): ExposureSummary {
  const samples = Math.max(10, Math.min(500, opts?.samples ?? 200));
  const rng = createRng(opts?.seed ?? 20261126);

  const outdoor24 = Array.from({ length: 24 }, (_, idx) => {
    const pt = forecast.hourly[idx % forecast.hourly.length];
    return Math.max(0, pt?.pm25 ?? 0);
  });
  const baseSources = buildIndoorSourceSchedule(room, 24);
  const defaults = VENTILATION.indoorPhysicsDefaults;
  const baseP = defaults.penetrationFactorP[room.leakiness];
  const baseAch = defaults.leakinessAch[room.leakiness];

  const nominalIndoor = simulateIndoorMassBalance(room, outdoor24, baseSources);
  const memberContexts = profile.members.map((m) => ({
    member: m,
    budget: computeMemberDailyBudget(m),
    contexts: build24hContexts(profile, m),
    doses: new Array<number>(samples),
  }));

  for (let s = 0; s < samples; s++) {
    const sampledP = sampleTriangular(rng, baseP * 0.85, baseP, Math.min(1, baseP * 1.15));
    const sampledAch = sampleTriangular(rng, baseAch * 0.7, baseAch, baseAch * 1.3);
    const sampledSrcMult = sampleTriangular(rng, 0.75, 1.0, 1.25);

    const sim = simulateIndoorMassBalance(room, outdoor24, baseSources, {
      penetrationP: sampledP,
      baseAch: sampledAch,
      sourceMultiplier: sampledSrcMult,
      fastMode: true,
    });

    const etaMap: Record<MaskType, number> = {
      none: 0,
      cloth: sampleTriangular(
        rng,
        getMaskEta('cloth').min,
        getMaskEta('cloth').mode,
        getMaskEta('cloth').max,
      ),
      surgical: sampleTriangular(
        rng,
        getMaskEta('surgical').min,
        getMaskEta('surgical').mode,
        getMaskEta('surgical').max,
      ),
      n95_loose: sampleTriangular(
        rng,
        getMaskEta('n95_loose').min,
        getMaskEta('n95_loose').mode,
        getMaskEta('n95_loose').max,
      ),
      n95_fitted: sampleTriangular(
        rng,
        getMaskEta('n95_fitted').min,
        getMaskEta('n95_fitted').mode,
        getMaskEta('n95_fitted').max,
      ),
    };

    for (const entry of memberContexts) {
      entry.doses[s] = computeSingleMemberDayDose(
        entry.member,
        entry.contexts,
        outdoor24,
        sim.hourlyIndoorPm25,
        etaMap,
      );
    }
  }

  const members: MemberExposureResult[] = memberContexts.map((entry) => {
    const doseUg = summarizePercentiles(entry.doses);
    const safeBudget = Math.max(1, entry.budget.whoBudgetUg);
    const whoPercent: UncertaintyRange = {
      p10: Number(((doseUg.p10 / safeBudget) * 100).toFixed(1)),
      p50: Number(((doseUg.p50 / safeBudget) * 100).toFixed(1)),
      p90: Number(((doseUg.p90 / safeBudget) * 100).toFixed(1)),
    };
    const eqPm25 = Number(
      (doseUg.p50 / Math.max(1, entry.budget.dailyBaselineVolumeM3)).toFixed(1),
    );
    const result: MemberExposureResult = {
      memberId: entry.member.id,
      name: entry.member.name,
      ageGroup: entry.member.ageGroup,
      budgetTier: entry.budget.tier,
      whoBudgetUg: entry.budget.whoBudgetUg,
      doseUg,
      whoPercent,
      whoPercentP50: whoPercent.p50,
      status: classifyBudgetStatus(whoPercent.p50),
      equivalent24hPm25: eqPm25,
    };
    if (opts?.includeCigaretteAnalogy) {
      result.cigaretteAnalogy = computeCigaretteAnalogy(eqPm25);
    }
    return result;
  });

  const outdoorMeanPm25 = Number(
    (outdoor24.reduce((a, b) => a + b, 0) / outdoor24.length).toFixed(1),
  );

  return {
    geohash5: forecast.geohash5,
    samples,
    outdoorMeanPm25,
    indoorMeanPm25: nominalIndoor.meanPm25,
    members,
    whoGuideline24hUgM3: BENCHMARKS.whoAqg2021.pm25_24h_ug_m3,
    disclaimer: BENCHMARKS.medicalDisclaimer,
  };
}
