import type {
  AirForecast,
  FamilyProfile,
  RoomProfile,
  SwapOption,
} from '@saanssaathi/schemas';
import { BENCHMARKS, EMISSION_FACTORS } from './config-loader.js';
import { computeExposureWithUncertainty } from './monte-carlo.js';

export function evaluateSwaps(
  profile: FamilyProfile,
  forecast: AirForecast,
  room: RoomProfile,
): SwapOption[] {
  const baseExp = computeExposureWithUncertainty(profile, forecast, room, {
    samples: 80,
    seed: 77,
  });
  const baseDoseP50 = Math.max(1, baseExp.members[0]?.doseUg.p50 ?? 100);

  return EMISSION_FACTORS.swaps.map((entry) => {
    // Personal dose reduction magnitude from versioned factor (negative factor = reduction)
    const reductionRatio = Math.max(0, -entry.personalExposureDeltaFactor);
    const pctP50 = Number((reductionRatio * 100).toFixed(1));
    const pctP10 = Number((pctP50 * 0.75).toFixed(1));
    const pctP90 = Number(Math.min(90, pctP50 * 1.25).toFixed(1));

    const ugP50 = Number((baseDoseP50 * reductionRatio).toFixed(1));
    const ugP10 = Number((ugP50 * 0.75).toFixed(1));
    const ugP90 = Number((ugP50 * 1.25).toFixed(1));

    const meaningfulPersonalBenefit = pctP50 >= 5;
    const category = entry.category as SwapOption['category'];

    return {
      id: entry.id,
      category,
      title: entry.title,
      titleHi: entry.titleHi,
      personalLedger: {
        doseDeltaUg: { p10: ugP10, p50: ugP50, p90: ugP90 },
        doseDeltaPercent: { p10: pctP10, p50: pctP50, p90: pctP90 },
        meaningfulPersonalBenefit,
      },
      cityLedger: {
        pm25GramsAvoidedPerDay: entry.cityAvoidedPerDay.pm25Grams,
        noxGramsAvoidedPerDay: entry.cityAvoidedPerDay.noxGrams,
        co2eGramsAvoidedPerDay: entry.cityAvoidedPerDay.co2eGrams,
      },
      honestyNote: entry.honestyNote,
      honestyNoteHi: entry.honestyNoteHi,
      receipt: {
        id: `receipt-swap-${entry.id}`,
        whatChanged: entry.title,
        impactHeadline: meaningfulPersonalBenefit
          ? `Mera Dose: ~${Math.round(pctP50)}% lower (${Math.round(pctP10)}–${Math.round(pctP90)}%) | City: ${entry.cityAvoidedPerDay.pm25Grams}g PM2.5 & ${entry.cityAvoidedPerDay.co2eGrams}g CO2e avoided/day`
          : `Mera Dose: minimal personal change (~${Math.round(pctP50)}%) | City: ${entry.cityAvoidedPerDay.pm25Grams}g PM2.5 & ${entry.cityAvoidedPerDay.co2eGrams}g CO2e avoided/day`,
        deltaPercent: { p10: pctP10, p50: pctP50, p90: pctP90 },
        deltaDoseUg: { p10: ugP10, p50: ugP50, p90: ugP90 },
        assumptions: [
          `Baseline daily inhaled dose = ${baseDoseP50} µg PM2.5 (${profile.members[0]?.name ?? 'member'})`,
          `Emission factor citation: ${entry.citation}`,
          'Honesty rule: personal microenvironment dose and city tailpipe/stack emissions are separated into two independent ledgers.',
        ],
        confidence: 'Medium',
        sources: [
          { label: EMISSION_FACTORS.source, url: EMISSION_FACTORS.url },
          { label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url },
        ],
        disclaimer: BENCHMARKS.medicalDisclaimer,
      },
    };
  });
}
