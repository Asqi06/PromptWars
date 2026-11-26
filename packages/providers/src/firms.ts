import { decodeGeohash5, type FireHotspot } from '@saanssaathi/schemas';

function computeDistanceAndBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): { distanceKm: number; bearing: FireHotspot['bearing'] } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const distanceKm = Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));

  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs: FireHotspot['bearing'][] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const bearing = dirs[Math.round(deg / 45) % 8] ?? 'NW';
  return { distanceKm, bearing };
}

/**
 * Optional free NASA FIRMS VIIRS biomass/stubble fire hotspot fetcher.
 */
export async function fetchNasaFirmsHotspots(
  geohash5: string,
  firmsKey?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FireHotspot[]> {
  if (!firmsKey) return [];
  const { lat, lon } = decodeGeohash5(geohash5);
  const box = `${(lon - 1.5).toFixed(2)},${(lat - 1.5).toFixed(2)},${(lon + 1.5).toFixed(2)},${(lat + 1.5).toFixed(2)}`;
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(firmsKey)}/VIIRS_SNPP_NRT/${box}/1`;

  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const csv = await res.text();
    const lines = csv.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const header = lines[0]!.split(',');
    const latIdx = header.indexOf('latitude');
    const lonIdx = header.indexOf('longitude');
    const frpIdx = header.indexOf('frp');
    const dateIdx = header.indexOf('acq_date');
    if (latIdx < 0 || lonIdx < 0 || frpIdx < 0) return [];

    const hotspots: FireHotspot[] = [];
    for (let i = 1; i < Math.min(lines.length, 25); i++) {
      const cols = lines[i]!.split(',');
      const fLat = Number(cols[latIdx]);
      const fLon = Number(cols[lonIdx]);
      const frpMw = Number(cols[frpIdx]);
      if (!Number.isFinite(fLat) || !Number.isFinite(fLon) || !Number.isFinite(frpMw)) continue;
      const { distanceKm, bearing } = computeDistanceAndBearing(lat, lon, fLat, fLon);
      hotspots.push({
        id: `firms-${i}`,
        distanceKm,
        bearing,
        frpMw: Math.max(0, frpMw),
        detectedAt: cols[dateIdx] ?? new Date().toISOString().slice(0, 10),
      });
    }
    return hotspots.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 10);
  } catch {
    return [];
  }
}
