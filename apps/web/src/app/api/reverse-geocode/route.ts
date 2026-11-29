import { NextResponse, type NextRequest } from 'next/server';
import { encodeGeohash5 } from '@saanssaathi/schemas';

/**
 * Privacy-preserving reverse geocode: accepts temporary browser lat/lon,
 * immediately quantizes to coarse ~5km geohash5 (never persisted), and returns a clean city label
 * using 100% free BigDataCloud reverse-geocode API (zero key required).
 */
export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get('lat'));
  const lon = Number(request.nextUrl.searchParams.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return NextResponse.json({ error: 'Valid lat and lon parameters required.' }, { status: 400 });
  }

  const geohash5 = encodeGeohash5(lat, lon);
  let cityLabel = `Area ${geohash5}`;

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&localityLanguage=en`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
      };
      const place = data.city || data.locality;
      if (place) {
        cityLabel = data.principalSubdivision ? `${place}, ${data.principalSubdivision}` : place;
      }
    }
  } catch {
    // Non-fatal: geohash5 still works cleanly with Open-Meteo
  }

  return NextResponse.json({ geohash5, cityLabel });
}
