import { describe, expect, it } from 'vitest';
import type { AirForecast, FamilyProfile, RoomProfile } from '@saanssaathi/schemas';
import {
  buildSmogDayPlan,
  computeExposureWithUncertainty,
  computeMemberDailyBudget,
  computeSegmentDose,
  diagnoseRoom,
  evaluateSchoolAir,
  evaluateSwaps,
  simulateIndoorMassBalance,
} from '../index.js';

function makeForecast(hourlyPm25: number[]): AirForecast {
  return {
    geohash5: 'ttnfv',
    generatedAt: '2026-11-26T00:00:00Z',
    provider: 'test',
    sourceQuality: 'live',
    hourly: hourlyPm25.map((pm25, idx) => ({
      timestamp: `2026-11-26T${String(idx % 24).padStart(2, '0')}:00:00Z`,
      hourOfDay: idx % 24,
      pm25,
      windSpeedKmh: idx >= 12 && idx <= 16 ? 12 : 3,
      boundaryLayerHeightM: idx >= 12 && idx <= 16 ? 900 : 180,
    })),
  };
}

const sunitaProfile: FamilyProfile = {
  id: 'sunita-1',
  label: 'Sunita Family',
  geohash5: 'ttnfv',
  cityLabel: 'New Delhi',
  language: 'hi',
  commuteMode: 'car',
  cookingFuel: 'lpg',
  heatingSource: 'none',
  members: [
    {
      id: 'aryan',
      name: 'Aryan',
      ageGroup: 'child',
      sensitivity: { asthma: true, copd: false, pregnant: false },
      defaultMask: 'n95_loose',
    },
    {
      id: 'sunita',
      name: 'Sunita',
      ageGroup: 'adult',
      sensitivity: { asthma: false, copd: false, pregnant: false },
      defaultMask: 'none',
    },
  ],
  routine: [
    {
      id: 'school',
      label: 'School morning walk',
      startHour: 8,
      endHour: 9,
      environment: 'outdoor',
      activity: 'moderate',
      mask: 'none',
      flexible: true,
    },
  ],
};

const sampleRoom: RoomProfile = {
  name: 'Bedroom',
  areaM2: 16,
  ceilingHeightM: 3,
  leakiness: 'average',
  purifierId: 'philips_ac1215',
  cadrM3h: 270,
  cookingFuel: 'lpg',
  hasExhaustFan: false,
  usesIncenseOrCoil: true,
  windowsOpenHours: [8, 9],
  cookingHours: [8, 19],
};

describe('Exposure Engine — Unit Tests', () => {
  it('computes inhaled dose exactly via C * VR * t * (1 - eta)', () => {
    // child moderate VR = 1.15 m3/h, n95_fitted mode eta = 0.94
    const dose = computeSegmentDose({
      pm25: 200,
      ageGroup: 'child',
      activity: 'moderate',
      hours: 1,
      mask: 'n95_fitted',
    });
    expect(dose).toBeCloseTo(200 * 1.15 * 1 * (1 - 0.94), 3);
  });

  it('applies stricter WHO-based daily budget for asthmatic children', () => {
    const aryan = computeMemberDailyBudget(sunitaProfile.members[0]!);
    const sunita = computeMemberDailyBudget(sunitaProfile.members[1]!);
    expect(aryan.tier).toBe('high_risk');
    expect(aryan.sensitivityMultiplier).toBeLessThan(sunita.sensitivityMultiplier);
    expect(aryan.whoBudgetUg).toBeLessThan(sunita.whoBudgetUg);
  });

  it('matches analytical steady-state indoor single-zone mass balance', () => {
    // C_out = 200, P = 0.8, a = 1.0, S = 0, k = 0.4, CADR = 240, V = 40 -> lambda = 7.4
    // steadyState = (0.8 * 1.0 * 200) / 7.4 = 21.6216
    const result = simulateIndoorMassBalance(
      {
        name: 'Analytical Room',
        areaM2: 40 / 3,
        ceilingHeightM: 3,
        leakiness: 'average',
        purifierId: 'custom',
        cadrM3h: 240,
        cookingFuel: 'induction',
        hasExhaustFan: true,
        usesIncenseOrCoil: false,
        windowsOpenHours: [],
        cookingHours: [],
      },
      Array(24).fill(200),
      Array(24).fill(0),
      { penetrationP: 0.8, baseAch: 1.0, depositionK: 0.4 },
    );
    expect(result.steadyStatePm25).toBeCloseTo(21.62, 1);
    expect(result.hourlyIndoorPm25[23]!).toBeCloseTo(21.62, 1);
  });

  it('diagnoses undersized purifier, computes DIY Corsi-Rosenthal box and plant myth-buster', () => {
    const forecast = makeForecast(Array(24).fill(320));
    const largeRoom: RoomProfile = {
      ...sampleRoom,
      areaM2: 45,
      ceilingHeightM: 3, // 135 m3 -> needs ~648 m3/h CADR
      cadrM3h: 150,
    };
    const diag = diagnoseRoom(largeRoom, forecast);
    expect(diag.simulation.isPurifierAdequate).toBe(false);
    expect(diag.simulation.recommendedCadrM3h).toBeGreaterThan(600);
    expect(diag.diyCorsiRosenthal.cadrM3hDefault).toBe(450);
    expect(diag.diyCorsiRosenthal.costInrRange).toEqual([2800, 4200]);
    expect(diag.plantMythBuster.plantsNeededForEquivalentCadr).toBeGreaterThan(10000);
  });

  it('evaluates Two Ledgers and marks honest low-personal-impact swaps', () => {
    const forecast = makeForecast(Array(24).fill(280));
    const swaps = evaluateSwaps(sunitaProfile, forecast, sampleRoom);
    const metro = swaps.find((s) => s.id === 'car_to_metro');
    const waste = swaps.find((s) => s.id === 'waste_segregation');
    expect(metro).toBeDefined();
    expect(metro!.cityLedger.co2eGramsAvoidedPerDay).toBeGreaterThan(2000);
    expect(waste!.personalLedger.meaningfulPersonalBenefit).toBe(false);
    expect(waste!.honestyNote.length).toBeGreaterThan(20);
  });

  it('runs 200-sample Monte-Carlo exposure in under 50ms and includes optional cigarette analogy', () => {
    const forecast = makeForecast(
      Array.from({ length: 24 }, (_, h) => (h >= 12 && h <= 16 ? 160 : 360)),
    );
    const t0 = performance.now();
    const summary = computeExposureWithUncertainty(sunitaProfile, forecast, sampleRoom, {
      samples: 200,
      seed: 42,
      includeCigaretteAnalogy: true,
    });
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(50);
    expect(summary.members).toHaveLength(2);
    expect(summary.members[0]!.doseUg.p10).toBeLessThanOrEqual(summary.members[0]!.doseUg.p50);
    expect(summary.members[0]!.doseUg.p50).toBeLessThanOrEqual(summary.members[0]!.doseUg.p90);
    expect(summary.members[0]!.cigaretteAnalogy?.disclaimer).toContain('not a medical claim');
  });

  it('handles extreme edge inputs without NaN or Infinity (Review Focus #5)', () => {
    const forecast = makeForecast(Array(24).fill(0));
    const emptyRoutineProfile: FamilyProfile = { ...sunitaProfile, routine: [] };
    const zeroRoom: RoomProfile = {
      ...sampleRoom,
      cadrM3h: 0,
      windowsOpenHours: [],
      cookingHours: [],
      usesIncenseOrCoil: false,
    };
    const sim = simulateIndoorMassBalance(zeroRoom, Array(24).fill(0), Array(24).fill(0), {
      baseAch: 0,
      depositionK: 0,
    });
    expect(sim.hourlyIndoorPm25.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    const exp = computeExposureWithUncertainty(emptyRoutineProfile, forecast, zeroRoom, {
      samples: 50,
      seed: 7,
    });
    expect(Number.isFinite(exp.members[0]!.doseUg.p50)).toBe(true);
    const plan = buildSmogDayPlan(emptyRoutineProfile, forecast, zeroRoom);
    expect(plan.hourlySlots.length).toBe(24);
    const school = evaluateSchoolAir(forecast);
    expect(school.status).toBe('GO');
    // Review I6: GO status must report 0 deltaPercent and 0 deltaDoseUg
    expect(school.receipt.deltaPercent).toEqual({ p10: 0, p50: 0, p90: 0 });
    expect(school.receipt.deltaDoseUg).toEqual({ p10: 0, p50: 0, p90: 0 });

    // Review I6: NaN/Infinity inputs to mass-balance and empty forecast to planner must never throw or yield NaN/Infinity
    const infSim = simulateIndoorMassBalance(zeroRoom, [Infinity, NaN, 50], [NaN, 0, 0], {
      baseAch: Number.NaN,
      depositionK: Number.NaN,
    });
    expect(infSim.hourlyIndoorPm25.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    const emptyPlan = buildSmogDayPlan(emptyRoutineProfile, { ...forecast, hourly: [] }, zeroRoom);
    expect(emptyPlan.hourlySlots.length).toBeGreaterThanOrEqual(1);
  });

  it('evaluates all three School Air Mode decision tiers (GO, MODIFY, NO_GO)', () => {
    const goDecision = evaluateSchoolAir(makeForecast(Array(24).fill(45)));
    expect(goDecision.status).toBe('GO');
    expect(goDecision.parentNoticeEn).toContain('proceed normally');

    const modifyDecision = evaluateSchoolAir(makeForecast(Array(24).fill(140)));
    expect(modifyDecision.status).toBe('MODIFY');
    expect(modifyDecision.receipt.deltaPercent.p50).toBeGreaterThan(0);

    const noGoDecision = evaluateSchoolAir(makeForecast(Array(24).fill(260)));
    expect(noGoDecision.status).toBe('NO_GO');
    expect(noGoDecision.parentNoticeHi.length).toBeGreaterThan(20);
  });
});
