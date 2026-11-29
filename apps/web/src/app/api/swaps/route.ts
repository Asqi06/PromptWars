import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { FamilyProfileSchema, RoomProfileSchema } from '@saanssaathi/schemas';
import { evaluateSwaps } from '@saanssaathi/engine';
import { parseJsonBody } from '@/lib/api-utils';
import { getServerRuntime } from '@/lib/server-runtime';

const SwapsBodySchema = z.object({
  profile: FamilyProfileSchema,
  room: RoomProfileSchema,
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = SwapsBodySchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { airProvider } = getServerRuntime();
  const forecast = await airProvider.getForecast(parsed.data.profile.geohash5, 24);
  const swaps = evaluateSwaps(parsed.data.profile, forecast, parsed.data.room);
  return NextResponse.json({ swaps, sourceQuality: forecast.sourceQuality });
}
