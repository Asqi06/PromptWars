import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { Geohash5Schema, RoomProfileSchema } from '@saanssaathi/schemas';
import { diagnoseRoom } from '@saanssaathi/engine';
import { parseJsonBody } from '@/lib/api-utils';
import { getServerRuntime } from '@/lib/server-runtime';

const RoomBodySchema = z.object({
  geohash5: Geohash5Schema.default('ttnfu'),
  room: RoomProfileSchema,
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = RoomBodySchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { airProvider } = getServerRuntime();
  const forecast = await airProvider.getForecast(parsed.data.geohash5, 24);
  const diagnosis = diagnoseRoom(parsed.data.room, forecast);
  return NextResponse.json(diagnosis);
}
