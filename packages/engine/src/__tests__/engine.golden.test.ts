import { describe, expect, it } from 'vitest';
import type { AirForecast, FamilyProfile, RoomProfile } from '@saanssaathi/schemas';
import {
  buildSmogDayPlan,
  computeExposureWithUncertainty,
  diagnoseRoom,
  evaluateSchoolAir,
} from '../index.js';

function diurnalForecast(morningPeak: number, afternoonDip: number): AirForecast {
  return {
    geohash5: 'ttnfv',
    generatedAt: '2026-11-26T00:00:00Z',
    provider: 'golden',
    sourceQuality: 'live',
    hourly: Array.from({ length: 24 }, (_, h) => {
      const isAfternoon = h >= 12 && h <= 16;
      const pm25 = isAfternoon ? afternoonDip : morningPeak;
      return {
        timestamp: `2026-11-26T${String(h).padStart(2, '0')}:00:00Z`,
        hourOfDay: h,
        pm25,
        windSpeedKmh: isAfternoon ? 13 : 3,
        boundaryLayerHeightM: isAfternoon ? 950 : 160,
      };
    }),
  };
}

describe('Exposure Engine — 5 Golden Scenarios (PRD Section 14)', () => {
  it('Golden 1: Sunita Delhi severe day (PM2.5 380 morning / 190 afternoon, asthmatic child)', () => {
    const profile: FamilyProfile = {
      id: 'golden-1',
      label: 'Sunita',
      geohash5: 'ttnfv',
      cityLabel: 'Delhi',
      language: 'hi',
      commuteMode: 'walk',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'aryan',
          name: 'Aryan',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          defaultMask: 'none',
        },
      ],
      routine: [
        {
          id: 'school-walk',
          label: 'Morning school walk',
          startHour: 8,
          endHour: 9,
          environment: 'outdoor',
          activity: 'moderate',
          mask: 'none',
          flexible: true,
        },
      ],
    };
    const room: RoomProfile = {
      name: '2BHK Living',
      areaM2: 20,
      ceilingHeightM: 3,
      leakiness: 'leaky',
      purifierId: 'none',
      cadrM3h: 0,
      cookingFuel: 'lpg',
      hasExhaustFan: false,
      usesIncenseOrCoil: false,
      windowsOpenHours: [8],
      cookingHours: [8, 20],
    };
    const forecast = diurnalForecast(380, 190);
    const exp = computeExposureWithUncertainty(profile, forecast, room, {
      samples: 200,
      seed: 101,
    });
    const plan = buildSmogDayPlan(profile, forecast, room);

    expect(exp.members[0]!.status).toBe('severe');
    expect(plan.emergencyTriggered).toBe(true);
    expect(plan.bestVentilationWindow.startHour).toBeGreaterThanOrEqual(12);
    expect(plan.recommendations.length).toBeGreaterThanOrEqual(2);
    expect(plan.recommendations[0]!.receipt.deltaPercent.p50).toBeGreaterThan(15);
  });

  it('Golden 2: Dadaji COPD Lucknow moderate-poor day (PM2.5 190)', () => {
    const profile: FamilyProfile = {
      id: 'golden-2',
      label: 'Dadaji',
      geohash5: 'tu9v5',
      cityLabel: 'Lucknow',
      language: 'hi',
      commuteMode: 'walk',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'dadaji',
          name: 'Dadaji',
          ageGroup: 'elder',
          sensitivity: { asthma: false, copd: true, pregnant: false },
          defaultMask: 'n95_fitted',
        },
      ],
      routine: [
        {
          id: 'park',
          label: 'Morning walk',
          startHour: 7,
          endHour: 8,
          environment: 'outdoor',
          activity: 'light',
          mask: 'none',
          flexible: true,
        },
      ],
    };
    const room: RoomProfile = {
      name: 'Bedroom',
      areaM2: 14,
      ceilingHeightM: 3,
      leakiness: 'average',
      purifierId: 'mi_4_lite',
      cadrM3h: 360,
      cookingFuel: 'lpg',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [14],
      cookingHours: [12],
    };
    const forecast = diurnalForecast(190, 110);
    const exp = computeExposureWithUncertainty(profile, forecast, room, {
      samples: 200,
      seed: 202,
    });
    expect(exp.members[0]!.whoPercentP50).toBeGreaterThan(100);
    expect(exp.members[0]!.budgetTier).toBe('high_risk');
  });

  it('Golden 3: Clean monsoon day (PM2.5 18) keeps standard adult near/under safe budget', () => {
    const profile: FamilyProfile = {
      id: 'golden-3',
      label: 'Clean Day',
      geohash5: 'ttnfv',
      cityLabel: 'Delhi',
      language: 'en',
      commuteMode: 'metro',
      cookingFuel: 'induction',
      heatingSource: 'none',
      members: [
        {
          id: 'adult',
          name: 'Rakesh',
          ageGroup: 'adult',
          sensitivity: { asthma: false, copd: false, pregnant: false },
          defaultMask: 'none',
        },
      ],
      routine: [],
    };
    const room: RoomProfile = {
      name: 'Flat',
      areaM2: 18,
      ceilingHeightM: 3,
      leakiness: 'average',
      purifierId: 'none',
      cadrM3h: 0,
      cookingFuel: 'induction',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [13, 14, 15],
      cookingHours: [19],
    };
    const forecast = diurnalForecast(18, 12);
    const exp = computeExposureWithUncertainty(profile, forecast, room, {
      samples: 200,
      seed: 303,
    });
    expect(exp.members[0]!.status).toBe('safe');
  });

  it('Golden 4: Heavy biomass cooking + incense spikes indoor PM2.5 above outdoor level', () => {
    const forecast = diurnalForecast(60, 50);
    const room: RoomProfile = {
      name: 'Kitchen-Living',
      areaM2: 12,
      ceilingHeightM: 2.8,
      leakiness: 'tight',
      purifierId: 'none',
      cadrM3h: 0,
      cookingFuel: 'biomass',
      hasExhaustFan: false,
      usesIncenseOrCoil: true,
      windowsOpenHours: [],
      cookingHours: [8, 19],
    };
    const diag = diagnoseRoom(room, forecast);
    expect(diag.simulation.peakPm25).toBeGreaterThan(150);
    expect(diag.cookingHacks.length).toBeGreaterThanOrEqual(2);
  });

  it('Golden 5: School Principal Ms. Kaur severe morning (PM2.5 290) yields NO_GO + bilingual notices', () => {
    const forecast = diurnalForecast(290, 180);
    const decision = evaluateSchoolAir(forecast);
    expect(decision.status).toBe('NO_GO');
    expect(decision.parentNoticeEn).toContain('indoor');
    expect(decision.parentNoticeHi).toContain('इनडोर');
    expect(decision.receipt.sources.length).toBeGreaterThan(0);
  });
});
