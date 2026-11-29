import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getAir } from '../air/route.js';
import { POST as postPlan } from '../plan/route.js';
import { POST as postCopilot } from '../copilot/route.js';
import { GET as getCircles, POST as postCircles } from '../circles/route.js';
import { POST as postRoom } from '../room/route.js';
import { POST as postRoomScan } from '../room/scan/route.js';
import { POST as postSchool } from '../school/route.js';
import { POST as postSwaps } from '../swaps/route.js';
import { GET as getGeocode } from '../geocode/route.js';
import { GET as getReverseGeocode } from '../reverse-geocode/route.js';
import { GET as getHealth } from '../health/route.js';
import { middleware } from '@/middleware.js';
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

  it('GET /api/air returns live/cached forecast and rejects invalid geohash with 400', async () => {
    const okRes = await getAir(new NextRequest('http://localhost/api/air?geohash=ttnfu&hours=24'));
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.airNow.geohash5).toBe('ttnfu');
    expect(okBody.forecast.hourly.length).toBeGreaterThanOrEqual(12);

    const badRes = await getAir(new NextRequest('http://localhost/api/air?geohash=INVALID!!'));
    expect(badRes.status).toBe(400);
  });

  it('POST /api/room and POST /api/swaps return physics outputs and reject malformed JSON', async () => {
    const roomRes = await postRoom(
      new NextRequest('http://localhost/api/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ geohash5: 'ttnfu', room: validRoom }),
      }),
    );
    expect(roomRes.status).toBe(200);
    const roomBody = await roomRes.json();
    expect(roomBody.simulation.recommendedCadrM3h).toBeGreaterThan(0);

    const swapsRes = await postSwaps(
      new NextRequest('http://localhost/api/swaps', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ profile: validProfile, room: validRoom }),
      }),
    );
    expect(swapsRes.status).toBe(200);
    const swapsBody = await swapsRes.json();
    expect(swapsBody.swaps.length).toBeGreaterThan(0);

    const badJsonRes = await postRoom(
      new NextRequest('http://localhost/api/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{invalid-json',
      }),
    );
    expect(badJsonRes.status).toBe(400);
  });

  it('POST /api/room/scan accepts valid PNG magic bytes and blocks disguised non-image payloads', async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
    ]).toString('base64');
    const okRes = await postRoomScan(
      new NextRequest('http://localhost/api/room/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imageBase64: validPng, mimeType: 'image/png' }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');

    const spoofed = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');
    const badRes = await postRoomScan(
      new NextRequest('http://localhost/api/room/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imageBase64: spoofed, mimeType: 'image/png' }),
      }),
    );
    expect(badRes.status).toBe(400);
  });

  it('GET /api/geocode and /api/reverse-geocode validate inputs safely', async () => {
    const shortQuery = await getGeocode(new NextRequest('http://localhost/api/geocode?q=a'));
    expect(shortQuery.status).toBe(200);
    expect((await shortQuery.json()).results.length).toBeGreaterThan(0);

    const badCoords = await getReverseGeocode(
      new NextRequest('http://localhost/api/reverse-geocode?lat=999&lon=999'),
    );
    expect(badCoords.status).toBe(400);
  });

  it('middleware enforces 413 payload limit and no-store cache headers on AI endpoints', () => {
    const oversized = middleware(
      new NextRequest('http://localhost/api/copilot', {
        method: 'POST',
        headers: { 'content-length': '4000000' },
      }),
    );
    expect(oversized.status).toBe(413);

    const aiRes = middleware(
      new NextRequest('http://localhost/api/copilot', {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.10' },
      }),
    );
    expect(aiRes.headers.get('cache-control')).toBe('no-store');
    expect(aiRes.headers.get('x-content-type-options')).toBe('nosniff');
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
