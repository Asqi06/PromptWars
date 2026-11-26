import { describe, expect, it } from 'vitest';
import { CircleStatsSchema } from '@saanssaathi/schemas';
import { createCircleStore } from '../index.js';

describe('@saanssaathi/storage — Mohalla Circle k-Anonymity (k >= 5)', () => {
  it('suppresses aggregates when memberCount < 5 and unlocks at 5 (Review Focus #4)', async () => {
    const store = createCircleStore({ seedDemoCircles: false });
    const circle = await store.createCircle({
      name: 'Dwarka Sector 12 RWA',
      geohash5: 'ttnfu',
      type: 'society',
    });

    for (let i = 1; i <= 4; i++) {
      const stats = await store.joinAndContribute(circle.circleId, {
        anonymousMemberId: `anon-fam-${i}`,
        pm25GramsAvoided: 10,
        noxGramsAvoided: 5,
        co2eGramsAvoided: 1500,
        childrenDoseSavedPercent: 25,
        updatedAt: '2026-11-26T09:00:00Z',
      });
      expect(CircleStatsSchema.safeParse(stats).success).toBe(true);
      expect(stats.memberCount).toBe(i);
      expect(stats.suppressed).toBe(true);
      expect(stats.aggregates).toBeNull();
    }

    const unlocked = await store.joinAndContribute(circle.circleId, {
      anonymousMemberId: 'anon-fam-5',
      pm25GramsAvoided: 20,
      noxGramsAvoided: 10,
      co2eGramsAvoided: 2000,
      childrenDoseSavedPercent: 35,
      updatedAt: '2026-11-26T09:05:00Z',
    });
    expect(CircleStatsSchema.safeParse(unlocked).success).toBe(true);
    expect(unlocked.memberCount).toBe(5);
    expect(unlocked.suppressed).toBe(false);
    expect(unlocked.aggregates?.totalPm25GramsAvoided).toBe(60);
    expect(unlocked.aggregates?.childrenDoseSavedPercentAvg).toBe(27);
  });

  it('re-suppresses aggregates when deleteParticipantData drops count below 5', async () => {
    const store = createCircleStore({ seedDemoCircles: false });
    const circle = await store.createCircle({
      name: 'Gomti Nagar Block B',
      geohash5: 'tu9v5',
      type: 'mohalla',
    });

    for (let i = 1; i <= 5; i++) {
      await store.joinAndContribute(circle.circleId, {
        anonymousMemberId: `member-${i}`,
        pm25GramsAvoided: 15,
        noxGramsAvoided: 4,
        co2eGramsAvoided: 1200,
        childrenDoseSavedPercent: 20,
        updatedAt: '2026-11-26T09:00:00Z',
      });
    }

    const del = await store.deleteParticipantData('member-5');
    expect(del.deletedCount).toBe(1);

    const after = await store.getCircleStats(circle.circleId);
    expect(after?.memberCount).toBe(4);
    expect(after?.suppressed).toBe(true);
    expect(after?.aggregates).toBeNull();
  });

  it('seeds ready-to-demo public Mohalla Circles by default with k >= 5', async () => {
    const store = createCircleStore({ seedDemoCircles: true });
    const circles = await store.listPublicCircles();
    expect(circles.length).toBeGreaterThanOrEqual(2);
    expect(circles.every((c) => CircleStatsSchema.safeParse(c).success)).toBe(true);
    expect(circles.some((c) => !c.suppressed && c.memberCount >= 5)).toBe(true);
  });
});
