import { decodeGeohash5 } from '@saanssaathi/schemas';

/**
 * Optional free-tier OpenAQ v3 ground-station PM2.5 enhancement (skipped when OPENAQ_API_KEY is absent).
 */
export async function fetchOpenAqGroundPm25(
  geohash5: string,
  apiKey?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number | null> {
  if (!apiKey) return null;
  const { lat, lon } = decodeGeohash5(geohash5);
  try {
    const url = `https://api.openaq.org/v3/locations?coordinates=${lat},${lon}&radius=15000&parameters_id=2&limit=3`;
    const res = await fetchImpl(url, {
      headers: { 'X-API-Key': apiKey },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{ sensors?: Array<{ latest?: { value?: number } }> }>;
    };
    const values: number[] = [];
    for (const loc of data.results ?? []) {
      for (const s of loc.sensors ?? []) {
        if (typeof s.latest?.value === 'number' && s.latest.value > 0 && s.latest.value < 2000) {
          values.push(s.latest.value);
        }
      }
    }
    if (values.length === 0) return null;
    return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1));
  } catch {
    return null;
  }
}
