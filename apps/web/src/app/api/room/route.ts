import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { Geohash5Schema, RoomProfileSchema } from '@saanssaathi/schemas';
import { diagnoseRoom } from '@saanssaathi/engine';
import { getServerRuntime } from '@/lib/server-runtime';

const RoomBodySchema = z.object({
  geohash5: Geohash5Schema.default('ttnfu'),
  room: RoomProfileSchema,
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = RoomBodySchema.safeParse(raw);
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
