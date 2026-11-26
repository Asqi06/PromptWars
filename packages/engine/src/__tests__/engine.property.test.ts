import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AirForecast, FamilyProfile, RoomProfile } from '@saanssaathi/schemas';
import {
  computeExposureWithUncertainty,
  computeSegmentDose,
  simulateIndoorMassBalance,
} from '../index.js';

describe('Exposure Engine — Property-Based Invariants (fast-check)', () => {
  it('dose is monotonically non-decreasing in PM2.5 concentration and time', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.double({ min: 0, max: 400, noNaN: true }),
        fc.double({ min: 0, max: 12, noNaN: true }),
        fc.double({ min: 0, max: 12, noNaN: true }),
        (c1, deltaC, t1, deltaT) => {
          const dBase = computeSegmentDose({
            pm25: c1,
            ageGroup: 'child',
            activity: 'moderate',
            hours: t1,
            mask: 'n95_loose',
          });
          const dHigherC = computeSegmentDose({
            pm25: c1 + deltaC,
            ageGroup: 'child',
            activity: 'moderate',
            hours: t1,
            mask: 'n95_loose',
          });
          const dLongerT = computeSegmentDose({
            pm25: c1,
            ageGroup: 'child',
            activity: 'moderate',
            hours: t1 + deltaT,
            mask: 'n95_loose',
          });
          expect(dHigherC).toBeGreaterThanOrEqual(dBase - 1e-9);
          expect(dLongerT).toBeGreaterThanOrEqual(dBase - 1e-9);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('increasing purifier CADR never raises indoor PM2.5 and stays non-negative/finite', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 5, max: 600, noNaN: true }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.double({ min: 10, max: 120, noNaN: true }),
        (outdoorPm, cadr1, extraCadr, areaM2) => {
          const baseRoom: RoomProfile = {
            name: 'Prop Room',
            areaM2,
            ceilingHeightM: 3,
            leakiness: 'average',
            purifierId: 'custom',
            cadrM3h: cadr1,
            cookingFuel: 'lpg',
            hasExhaustFan: false,
            usesIncenseOrCoil: false,
            windowsOpenHours: [],
            cookingHours: [19],
          };
          const sim1 = simulateIndoorMassBalance(
            baseRoom,
            Array(24).fill(outdoorPm),
            Array(24).fill(500),
          );
          const sim2 = simulateIndoorMassBalance(
            { ...baseRoom, cadrM3h: cadr1 + extraCadr },
            Array(24).fill(outdoorPm),
            Array(24).fill(500),
          );
          expect(sim2.meanPm25).toBeLessThanOrEqual(sim1.meanPm25 + 1e-6);
          expect(sim2.steadyStatePm25).toBeLessThanOrEqual(sim1.steadyStatePm25 + 1e-6);
          expect(sim2.hourlyIndoorPm25.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
        },
      ),
      { numRuns: 80 },
    );
  });

  it('Monte-Carlo uncertainty ranges always satisfy 0 <= p10 <= p50 <= p90', () => {
    const profile: FamilyProfile = {
      id: 'p1',
      label: 'Prop Family',
      geohash5: 'ttnfv',
      cityLabel: 'Delhi',
      language: 'en',
      commuteMode: 'walk',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'm1',
          name: 'Kid',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          defaultMask: 'n95_loose',
        },
      ],
      routine: [
        {
          id: 'r1',
          label: 'Walk',
          startHour: 8,
          endHour: 9,
          environment: 'outdoor',
          activity: 'moderate',
          mask: 'n95_loose',
          flexible: true,
        },
      ],
    };

    fc.assert(
      fc.property(
        fc.double({ min: 5, max: 500, noNaN: true }),
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.integer({ min: 1, max: 1000 }),
        (pm25, cadrM3h, seed) => {
          const forecast: AirForecast = {
            geohash5: 'ttnfv',
            generatedAt: '2026-11-26T00:00:00Z',
            provider: 'prop',
            sourceQuality: 'live',
            hourly: Array.from({ length: 24 }, (_, h) => ({
              timestamp: `2026-11-26T${String(h).padStart(2, '0')}:00:00Z`,
              hourOfDay: h,
              pm25,
              windSpeedKmh: 6,
              boundaryLayerHeightM: 400,
            })),
          };
          const room: RoomProfile = {
            name: 'R',
            areaM2: 18,
            ceilingHeightM: 3,
            leakiness: 'average',
            purifierId: 'custom',
            cadrM3h,
            cookingFuel: 'lpg',
            hasExhaustFan: true,
            usesIncenseOrCoil: false,
            windowsOpenHours: [],
            cookingHours: [8],
          };
          const out = computeExposureWithUncertainty(profile, forecast, room, {
            samples: 60,
            seed,
          });
          const m = out.members[0]!;
          expect(m.doseUg.p10).toBeGreaterThanOrEqual(0);
          expect(m.doseUg.p10).toBeLessThanOrEqual(m.doseUg.p50);
          expect(m.doseUg.p50).toBeLessThanOrEqual(m.doseUg.p90);
        },
      ),
      { numRuns: 40 },
    );
  });
});
