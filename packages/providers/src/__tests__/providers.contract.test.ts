import { describe, expect, it, vi } from 'vitest';
import { AirForecastSchema, AirNowSchema } from '@saanssaathi/schemas';
import {
  createCacheAdapter,
  createCompositeAirProvider,
  createOpenMeteoProvider,
  geocodePlace,
} from '../index.js';

function makeMockFetch() {
  return vi.fn(async (input: string | URL | Request) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('air-quality-api.open-meteo.com')) {
      const hours = Array.from(
        { length: 24 },
        (_, h) => `2026-11-26T${String(h).padStart(2, '0')}:00`,
      );
      return new Response(
        JSON.stringify({
          hourly: {
            time: hours,
            pm2_5: hours.map((_, h) => (h >= 12 && h <= 15 ? 140 : 310)),
            pm10: hours.map(() => 420),
            nitrogen_dioxide: hours.map(() => 45),
            ozone: hours.map(() => 32),
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.includes('api.open-meteo.com/v1/forecast')) {
      const hours = Array.from(
        { length: 24 },
        (_, h) => `2026-11-26T${String(h).padStart(2, '0')}:00`,
      );
      return new Response(
        JSON.stringify({
          hourly: {
            time: hours,
            wind_speed_10m: hours.map((_, h) => (h >= 12 && h <= 15 ? 11 : 3.5)),
            boundary_layer_height: hours.map((_, h) => (h >= 12 && h <= 15 ? 850 : 190)),
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.includes('geocoding-api.open-meteo.com')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              name: 'New Delhi',
              admin1: 'Delhi',
              country: 'India',
              latitude: 28.6139,
              longitude: 77.209,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.includes('firms.modaps.eosdis.nasa.gov')) {
      return new Response(
        'latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight\n29.5,76.5,330,0.4,0.4,2026-11-26,0730,N,VIIRS,n,2.0NRT,290,48.5,D\n',
        { status: 200, headers: { 'content-type': 'text/csv' } },
      );
    }
    return new Response('Not Found', { status: 404 });
  });
}

describe('@saanssaathi/providers — Contract Tests', () => {
  it('merges Open-Meteo AQ + weather forecast into valid AirForecastSchema', async () => {
    const mockFetch = makeMockFetch();
    const provider = createOpenMeteoProvider(mockFetch as unknown as typeof fetch);
    const forecast = await provider.getForecast('ttnfv', 24);
    expect(AirForecastSchema.safeParse(forecast).success).toBe(true);
    expect(forecast.hourly).toHaveLength(24);
    expect(forecast.hourly[13]!.boundaryLayerHeightM).toBe(850);
    expect(forecast.sourceQuality).toBe('live');

    const now = await provider.getAirNow('ttnfv');
    expect(AirNowSchema.safeParse(now).success).toBe(true);
  });

  it('geocodes place query to coarse geohash-5 without returning raw GPS', async () => {
    const mockFetch = makeMockFetch();
    const results = await geocodePlace('Delhi', mockFetch as unknown as typeof fetch);
    expect(results).toHaveLength(1);
    expect(results[0]!.geohash5).toBe('ttnfu');
    expect('latitude' in results[0]!).toBe(false);
  });

  it('coalesces concurrent requests and serves warm cache hits', async () => {
    const mockFetch = makeMockFetch();
    const cache = createCacheAdapter();
    const composite = createCompositeAirProvider({
      cache,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    // 5 concurrent requests for the same geohash should trigger only 1 Open-Meteo pair (2 HTTP calls)
    const results = await Promise.all(
      Array.from({ length: 5 }, () => composite.getForecast('ttnfv', 24)),
    );
    expect(results).toHaveLength(5);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Subsequent call hits cache with zero extra network calls
    const cached = await composite.getForecast('ttnfv', 24);
    expect(cached.sourceQuality).toBe('cached');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(cache.stats().hits).toBeGreaterThanOrEqual(1);
  });

  it('degrades gracefully to labelled "estimated" baseline on upstream outage (Review Focus #3)', async () => {
    const failingFetch = vi.fn(async () => new Response('Service Unavailable', { status: 503 }));
    const composite = createCompositeAirProvider({
      cache: createCacheAdapter(),
      fetchImpl: failingFetch as unknown as typeof fetch,
    });

    const forecast = await composite.getForecast('ttnfv', 24);
    expect(AirForecastSchema.safeParse(forecast).success).toBe(true);
    expect(forecast.sourceQuality).toBe('estimated');
    expect(forecast.hourly).toHaveLength(24);
    // Review I3: Estimated baseline must align hourly[h].hourOfDay === h % 24
    expect(forecast.hourly[0]!.hourOfDay).toBe(0);
    expect(forecast.hourly[13]!.hourOfDay).toBe(13);
  });

  it('returns empty fire hotspots when FIRMS key omitted and parses CSV when key provided', async () => {
    const mockFetch = makeMockFetch();
    const withoutKey = createCompositeAirProvider({
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(await withoutKey.getNearbyFires('ttnfv')).toEqual([]);

    const withKey = createCompositeAirProvider({
      firmsKey: 'free-demo-key',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const fires = await withKey.getNearbyFires('ttnfv');
    expect(fires.length).toBeGreaterThanOrEqual(1);
    expect(fires[0]!.frpMw).toBeCloseTo(48.5, 1);
  });
});
