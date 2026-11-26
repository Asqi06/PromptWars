import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { Geohash5Schema } from '@saanssaathi/schemas';
import { evaluateSchoolAir } from '@saanssaathi/engine';
import { getServerRuntime } from '@/lib/server-runtime';

const SchoolBodySchema = z.object({
  geohash5: Geohash5Schema.default('ttnfu'),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = SchoolBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid geohash5.' }, { status: 400 });
  }

  const { airProvider } = getServerRuntime();
  const forecast = await airProvider.getForecast(parsed.data.geohash5, 24);
  const decision = evaluateSchoolAir(forecast);
  return NextResponse.json({ ...decision, sourceQuality: forecast.sourceQuality });
}
