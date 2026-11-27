import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { FamilyProfileSchema, RoomProfileSchema } from '@saanssaathi/schemas';
import { buildSmogDayPlan, computeExposureWithUncertainty } from '@saanssaathi/engine';
import { getServerRuntime } from '@/lib/server-runtime';

const PlanBodySchema = z.object({
  profile: FamilyProfileSchema,
  room: RoomProfileSchema,
  includeCigaretteAnalogy: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = PlanBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { profile, room, includeCigaretteAnalogy } = parsed.data;
  const { airProvider } = getServerRuntime();
  // Fetch 48h forecast first so getAirNow hits the warm cache without duplicate upstream calls
  const [forecast, fires] = await Promise.all([
    airProvider.getForecast(profile.geohash5, 48),
    airProvider.getNearbyFires(profile.geohash5),
  ]);
  const airNow = await airProvider.getAirNow(profile.geohash5);

  const exposure = computeExposureWithUncertainty(profile, forecast, room, {
    samples: 200,
    seed: 20261126,
    includeCigaretteAnalogy,
  });
  const plan = buildSmogDayPlan(profile, forecast, room);

  return NextResponse.json({ airNow, forecast, fires, exposure, plan });
}
