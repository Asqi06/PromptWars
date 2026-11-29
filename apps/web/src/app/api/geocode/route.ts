import { NextResponse, type NextRequest } from 'next/server';
import { geocodePlace } from '@saanssaathi/providers';

const BUILTIN_CITIES = [
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', geohash5: 'ttnfu' },
  { name: 'Noida', admin1: 'Uttar Pradesh', country: 'India', geohash5: 'ttng4' },
  { name: 'Gurugram', admin1: 'Haryana', country: 'India', geohash5: 'ttnf4' },
  { name: 'Lucknow', admin1: 'Uttar Pradesh', country: 'India', geohash5: 'tu9v5' },
  { name: 'Patna', admin1: 'Bihar', country: 'India', geohash5: 'tutg4' },
  { name: 'Kolkata', admin1: 'West Bengal', country: 'India', geohash5: 'tun8z' },
  { name: 'Kanpur', admin1: 'Uttar Pradesh', country: 'India', geohash5: 'tu97y' },
  { name: 'Chandigarh', admin1: 'Chandigarh', country: 'India', geohash5: 'ttq0r' },
  { name: 'Ahmedabad', admin1: 'Gujarat', country: 'India', geohash5: 'ts5ek' },
  { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', geohash5: 'te7ud' },
];

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim();
  if (q.length < 2) {
    return NextResponse.json({ results: BUILTIN_CITIES });
  }

  try {
    const live = await geocodePlace(q);
    if (live.length > 0) {
      return NextResponse.json({ results: live });
    }
  } catch {
    // Fall back to curated Indian city list
  }

  const lower = q.toLowerCase();
  const filtered = BUILTIN_CITIES.filter(
    (c) => c.name.toLowerCase().includes(lower) || c.admin1.toLowerCase().includes(lower),
  );
  return NextResponse.json({
    results: filtered.length > 0 ? filtered : BUILTIN_CITIES.slice(0, 5),
  });
}
