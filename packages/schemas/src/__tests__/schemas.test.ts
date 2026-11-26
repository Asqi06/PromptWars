import { describe, expect, it } from 'vitest';
import {
  CircleStatsSchema,
  FamilyProfileSchema,
  RoomProfileSchema,
  UncertaintyRangeSchema,
  decodeGeohash5,
  encodeGeohash5,
} from '../index.js';

describe('@saanssaathi/schemas', () => {
  it('encodes and decodes New Delhi to coarse 5-char geohash', () => {
    const hash = encodeGeohash5(28.6139, 77.209);
    expect(hash).toMatch(/^[0-9bcdefghjkmnpqrstuvwxyz]{5}$/);
    const decoded = decodeGeohash5(hash);
    expect(Math.abs(decoded.lat - 28.6139)).toBeLessThan(0.05);
    expect(Math.abs(decoded.lon - 77.209)).toBeLessThan(0.05);
  });

  it('rejects exact GPS coordinates and free-text medical fields in FamilyProfileSchema', () => {
    const valid = FamilyProfileSchema.safeParse({
      id: 'fam-1',
      label: 'Sunita Family',
      geohash5: 'ttnfv',
      cityLabel: 'New Delhi',
      language: 'hi',
      members: [
        {
          id: 'm1',
          name: 'Aryan',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          defaultMask: 'n95_fitted',
        },
      ],
      routine: [
        {
          id: 'r1',
          label: 'School commute',
          startHour: 8,
          endHour: 9,
          environment: 'outdoor',
          activity: 'moderate',
          mask: 'n95_loose',
        },
      ],
    });
    expect(valid.success).toBe(true);

    const withGps = FamilyProfileSchema.safeParse({
      id: 'fam-1',
      label: 'Sunita',
      geohash5: 'ttnfv',
      lat: 28.6139,
      lon: 77.209,
      cityLabel: 'New Delhi',
      language: 'en',
      members: [
        {
          id: 'm1',
          name: 'Aryan',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          defaultMask: 'none',
        },
      ],
      routine: [],
    });
    expect(withGps.success).toBe(false);

    const withMedicalText = FamilyProfileSchema.safeParse({
      id: 'fam-1',
      label: 'Sunita',
      geohash5: 'ttnfv',
      cityLabel: 'New Delhi',
      language: 'en',
      members: [
        {
          id: 'm1',
          name: 'Aryan',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          medicalHistoryNotes: 'Takes inhaler twice daily',
          defaultMask: 'none',
        },
      ],
      routine: [],
    });
    expect(withMedicalText.success).toBe(false);
  });

  it('rejects non-positive room volume and negative CADR (Review Focus #5)', () => {
    const zeroVol = RoomProfileSchema.safeParse({
      name: 'Bedroom',
      areaM2: 0,
      ceilingHeightM: 3,
      leakiness: 'average',
      purifierId: 'none',
      cadrM3h: 0,
      cookingFuel: 'lpg',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [13, 14],
    });
    expect(zeroVol.success).toBe(false);

    const negCadr = RoomProfileSchema.safeParse({
      name: 'Bedroom',
      areaM2: 18,
      ceilingHeightM: 3,
      leakiness: 'average',
      purifierId: 'none',
      cadrM3h: -50,
      cookingFuel: 'lpg',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [],
    });
    expect(negCadr.success).toBe(false);
  });

  it('rejects inverted uncertainty bounds p10 > p50 or p50 > p90', () => {
    expect(UncertaintyRangeSchema.safeParse({ p10: 20, p50: 30, p90: 40 }).success).toBe(true);
    expect(UncertaintyRangeSchema.safeParse({ p10: 35, p50: 30, p90: 40 }).success).toBe(false);
    expect(UncertaintyRangeSchema.safeParse({ p10: 20, p50: 45, p90: 40 }).success).toBe(false);
  });

  it('enforces k-anonymity k >= 5 on CircleStatsSchema (Review Focus #4)', () => {
    const validSuppressed = CircleStatsSchema.safeParse({
      circleId: 'c1',
      name: 'Mayur Vihar',
      type: 'society',
      geohash5: 'ttnfv',
      memberCount: 4,
      minRequired: 5,
      suppressed: true,
      aggregates: null,
    });
    expect(validSuppressed.success).toBe(true);

    const leakedSmallCircle = CircleStatsSchema.safeParse({
      circleId: 'c1',
      name: 'Mayur Vihar',
      type: 'society',
      geohash5: 'ttnfv',
      memberCount: 3,
      minRequired: 5,
      suppressed: false,
      aggregates: {
        totalPm25GramsAvoided: 12,
        totalNoxGramsAvoided: 4,
        totalCo2eGramsAvoided: 3000,
        childrenDoseSavedPercentAvg: 24,
      },
    });
    expect(leakedSmallCircle.success).toBe(false);
  });
});
