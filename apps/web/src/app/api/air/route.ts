import { NextResponse, type NextRequest } from 'next/server';
import { Geohash5Schema } from '@saanssaathi/schemas';
import { getServerRuntime } from '@/lib/server-runtime';

export async function GET(request: NextRequest) {
  const rawHash = request.nextUrl.searchParams.get('geohash') ?? 'ttnfu';
  const parsedHash = Geohash5Schema.safeParse(rawHash.toLowerCase());
  if (!parsedHash.success) {
    return NextResponse.json({ error: 'Invalid coarse geohash5 parameter.' }, { status: 400 });
  }

  const hoursParam = Number(request.nextUrl.searchParams.get('hours') ?? 24);
  const hours = Number.isFinite(hoursParam)
    ? Math.max(12, Math.min(48, Math.round(hoursParam)))
    : 24;

  const { airProvider } = getServerRuntime();
  const [forecast, fires] = await Promise.all([
    airProvider.getForecast(parsedHash.data, hours),
    airProvider.getNearbyFires(parsedHash.data),
  ]);
  const airNow = await airProvider.getAirNow(parsedHash.data);

  return NextResponse.json(
    { airNow, forecast, fires, cacheStats: airProvider.cacheStats() },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
