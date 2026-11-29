import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as postPlan } from '../plan/route.js';
import { POST as postCopilot } from '../copilot/route.js';
import { GET as getCircles, POST as postCircles } from '../circles/route.js';
import { POST as postSchool } from '../school/route.js';
import { GET as getHealth } from '../health/route.js';
import { checkRateLimit } from '@/lib/rate-limit.js';
import { resetServerRuntime } from '@/lib/server-runtime.js';

const savedGeminiKey = process.env.GEMINI_API_KEY;
beforeAll(() => {
  delete process.env.GEMINI_API_KEY;
  resetServerRuntime();
});
afterAll(() => {
  if (savedGeminiKey) process.env.GEMINI_API_KEY = savedGeminiKey;
  resetServerRuntime();
});

const validProfile = {
  id: 'sunita-1',
  label: 'Sunita Family',
  geohash5: 'ttnfu',
  cityLabel: 'New Delhi',
  language: 'hi' as const,
  commuteMode: 'walk' as const,
  cookingFuel: 'lpg' as const,
  heatingSource: 'none' as const,
  members: [
    {
      id: 'aryan',
      name: 'Aryan',
      ageGroup: 'child' as const,
      sensitivity: { asthma: true, copd: false, pregnant: false },
      defaultMask: 'none' as const,
    },
  ],
  routine: [
    {
      id: 'school',
      label: 'School walk',
      startHour: 8,
      endHour: 9,
      environment: 'outdoor' as const,
      activity: 'moderate' as const,
      mask: 'none' as const,
      flexible: true,
    },
  ],
};

const validRoom = {
  name: 'Bedroom',
  areaM2: 18,
  ceilingHeightM: 3,
  leakiness: 'average' as const,
  purifierId: 'none',
  cadrM3h: 0,
  cookingFuel: 'lpg' as const,
  hasExhaustFan: false,
  usesIncenseOrCoil: false,
  windowsOpenHours: [8],
  cookingHours: [8, 19],
};

describe('Next.js API Route Handlers — Integration Tests', () => {
  it('POST /api/plan returns exposure, plan, and Impact Receipt with ordered p10<=p50<=p90', async () => {
    const req = new NextRequest('http://localhost/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile: validProfile, room: validRoom }),
    });
    const res = await postPlan(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.exposure.members).toHaveLength(1);
    const r = body.plan.recommendations[0].receipt;
    expect(r.deltaPercent.p10).toBeLessThanOrEqual(r.deltaPercent.p50);
    expect(r.deltaPercent.p50).toBeLessThanOrEqual(r.deltaPercent.p90);
  });

  it('POST /api/plan rejects malformed payload with HTTP 400', async () => {
    const req = new NextRequest('http://localhost/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        profile: { ...validProfile, geohash5: 'INVALID' },
        room: { ...validRoom, areaM2: -10 },
      }),
    });
    const res = await postPlan(req);
    expect(res.status).toBe(400);
  });

  it('POST /api/copilot catches Hindi chest-pain red-flag with zero LLM key', async () => {
    const req = new NextRequest('http://localhost/api/copilot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: 'seene mein dard aur saans phool rahi hai',
        language: 'hi',
        profile: validProfile,
        room: validRoom,
      }),
    });
    const res = await postCopilot(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe('emergency_red_flag');
    expect(body.emergency_alert.emergencyContacts.join(' ')).toContain('108');
  });

  it('POST /api/copilot returns deterministic receipt when GEMINI_API_KEY is absent (Review Focus #3)', async () => {
    const req = new NextRequest('http://localhost/api/copilot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: 'When should Aryan walk to school tomorrow?',
        language: 'en',
        profile: validProfile,
        room: validRoom,
      }),
    });
    const res = await postCopilot(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.impact_receipt).not.toBeNull();
    expect(body.usedFallback).toBe(true);
  });

  it('POST /api/circles creates k-anonymous circle and supports delete_my_data', async () => {
    const createReq = new NextRequest('http://localhost/api/circles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: 'Test Vasant Kunj RWA',
        geohash5: 'ttnfu',
        type: 'society',
      }),
    });
    const createRes = await postCircles(createReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    const contribReq = new NextRequest('http://localhost/api/circles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'contribute',
        circleId: created.circle.circleId,
        contribution: {
          anonymousMemberId: 'anon-test-1',
          pm25GramsAvoided: 12,
          noxGramsAvoided: 4,
          co2eGramsAvoided: 1800,
          childrenDoseSavedPercent: 28,
          updatedAt: '2026-11-26T10:00:00Z',
        },
      }),
    });
    const contribRes = await postCircles(contribReq);
    expect(contribRes.status).toBe(200);
    const stats = await contribRes.json();
    expect(stats.suppressed).toBe(true);
    expect(stats.aggregates).toBeNull();

    const listRes = await getCircles(new NextRequest('http://localhost/api/circles'));
    expect(listRes.status).toBe(200);

    const delReq = new NextRequest('http://localhost/api/circles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'delete_my_data', anonymousMemberId: 'anon-test-1' }),
    });
    const delRes = await postCircles(delReq);
    expect(delRes.status).toBe(200);
    const delBody = await delRes.json();
    expect(delBody.deletedCount).toBeGreaterThanOrEqual(1);
  });

  it('POST /api/school returns GO/MODIFY/NO_GO with bilingual parent notices', async () => {
    const req = new NextRequest('http://localhost/api/school', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ geohash5: 'ttnfu' }),
    });
    const res = await postSchool(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(['GO', 'MODIFY', 'NO_GO']).toContain(body.status);
    expect(body.parentNoticeEn.length).toBeGreaterThan(20);
    expect(body.parentNoticeHi.length).toBeGreaterThan(20);
  });

  it('GET /api/health returns provider readiness and deterministic physics status', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.providers.openMeteo).toBe('enabled_free');
    expect(body.engine.deterministicPhysics).toBe(true);
  });

  it('POST /api/copilot accepts multi-turn history and returns grounding metadata', async () => {
    const req = new NextRequest('http://localhost/api/copilot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: 'What about our room purifier?',
        language: 'en',
        profile: validProfile,
        room: validRoom,
        history: [
          { role: 'user', text: 'When should Aryan walk to school?' },
          { role: 'assistant', text: 'Afternoon 2 PM is safest.' },
        ],
      }),
    });
    const res = await postCopilot(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.groundingVerified).toBe(true);
    expect(body.toolsInvoked).toContain('simulate_room');
    expect(body.modelUsed).toBeTruthy();
  });

  it('rate limiter enforces sliding-window threshold and returns allowed=false after limit', () => {
    const key = `test-ip-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit(key, 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
