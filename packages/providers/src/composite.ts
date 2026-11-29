import {
  AirForecastSchema,
  AirNowSchema,
  type AirForecast,
  type AirNow,
  type FireHotspot,
} from '@saanssaathi/schemas';
import { createCacheAdapter } from './cache.js';
import { fetchNasaFirmsHotspots } from './firms.js';
import { createOpenMeteoProvider } from './open-meteo.js';
import { fetchOpenAqGroundPm25 } from './openaq.js';
import type { CacheAdapter, CompositeAirProvider } from './types.js';

/**
 * Deterministic seasonal Indo-Gangetic fallback curve used ONLY when all upstream APIs fail and cache is cold.
 * Always explicitly marked sourceQuality: "estimated".
 */
export function buildEstimatedBaselineForecast(geohash5: string, hours = 24): AirForecast {
  const clampedHours = Math.max(1, Math.min(72, Math.round(hours)));
  const now = new Date();
  // Align hourly[0] to local midnight 00:00 so hour index matches clock hour (0..23)
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const hourly = Array.from({ length: clampedHours }, (_, idx) => {
    const dt = new Date(startOfDay.getTime() + idx * 3600_000);
    const hourOfDay = idx % 24;
    // Typical North India winter diurnal curve: morning & night inversion peaks, afternoon dip
    const isAfternoon = hourOfDay >= 12 && hourOfDay <= 16;
    const isPeak = (hourOfDay >= 6 && hourOfDay <= 9) || hourOfDay >= 20 || hourOfDay <= 2;
    const pm25 = isAfternoon ? 135 : isPeak ? 275 : 205;
    return {
      timestamp: dt.toISOString(),
      hourOfDay,
      pm25,
      pm10: Math.round(pm25 * 1.45),
      no2: isPeak ? 58 : 34,
      o3: isAfternoon ? 62 : 24,
      windSpeedKmh: isAfternoon ? 11 : 4,
      boundaryLayerHeightM: isAfternoon ? 880 : isPeak ? 180 : 420,
    };
  });

  return AirForecastSchema.parse({
    geohash5,
    generatedAt: now.toISOString(),
    provider: 'saanssaathi-seasonal-baseline',
    sourceQuality: 'estimated',
    hourly,
  });
}

export function createCompositeAirProvider(opts?: {
  cache?: CacheAdapter;
  openAqKey?: string;
  firmsKey?: string;
  fetchImpl?: typeof fetch;
  ttlSeconds?: number;
}): CompositeAirProvider {
  const cache = opts?.cache ?? createCacheAdapter();
  const fetchImpl = opts?.fetchImpl ?? fetch;
  const openMeteo = createOpenMeteoProvider(fetchImpl);
  const ttlSeconds = opts?.ttlSeconds ?? 1800; // 30 minutes
  const inFlight = new Map<string, Promise<AirForecast>>();

  async function getForecast(geohash5: string, hours = 24): Promise<AirForecast> {
    const normalizedHash = geohash5.toLowerCase();
    const clampedHours = Math.max(1, Math.min(72, Math.round(hours)));
    const cacheKey = `forecast:${normalizedHash}:${clampedHours}`;

    const cached = await cache.get<AirForecast>(cacheKey);
    if (cached) {
      return { ...cached, sourceQuality: 'cached' };
    }
    // Reuse cached 48h forecast when 24h (or fewer hours) is requested -> boosts cache hit rate
    if (clampedHours < 48) {
      const cached48 = await cache.get<AirForecast>(`forecast:${normalizedHash}:48`);
      if (cached48 && cached48.hourly.length >= clampedHours) {
        return {
          ...cached48,
          sourceQuality: 'cached',
          hourly: cached48.hourly.slice(0, clampedHours),
        };
      }
    }

    const existing = inFlight.get(cacheKey);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      try {
        const live = await openMeteo.getForecast(normalizedHash, clampedHours);
        // Optional ground-station nudge if OpenAQ key provided
        const groundPm = await fetchOpenAqGroundPm25(normalizedHash, opts?.openAqKey, fetchImpl);
        if (groundPm !== null && live.hourly[0]) {
          live.hourly[0] = { ...live.hourly[0], pm25: groundPm };
        }
        await cache.set(cacheKey, live, ttlSeconds);
        return live;
      } catch {
        return buildEstimatedBaselineForecast(normalizedHash, clampedHours);
      } finally {
        inFlight.delete(cacheKey);
      }
    })();

    inFlight.set(cacheKey, promise);
    return promise;
  }

  return {
    name: 'composite-free-air',
    getForecast,
    async getAirNow(geohash5: string): Promise<AirNow> {
      const fc = await getForecast(geohash5, 24);
      // Approximate IST (UTC+5:30) fallback when running on UTC serverless hosts
      const istHour = Math.floor(((Date.now() / 60_000 + 330) % 1440) / 60);
      const pt = fc.hourly.find((h) => h.hourOfDay === istHour) ?? fc.hourly[0]!;
      return AirNowSchema.parse({
        geohash5: fc.geohash5,
        observedAt: pt.timestamp,
        pm25: pt.pm25,
        pm10: pt.pm10,
        no2: pt.no2,
        o3: pt.o3,
        windSpeedKmh: pt.windSpeedKmh,
        boundaryLayerHeightM: pt.boundaryLayerHeightM,
        temperatureC: pt.temperatureC,
        humidityPct: pt.humidityPct,
        provider: fc.provider,
        sourceQuality: fc.sourceQuality,
      });
    },
    async getNearbyFires(geohash5: string): Promise<FireHotspot[]> {
      const key = `fires:${geohash5.toLowerCase()}`;
      const cached = await cache.get<FireHotspot[]>(key);
      if (cached) return cached;
      const fires = await fetchNasaFirmsHotspots(geohash5, opts?.firmsKey, fetchImpl);
      if (fires.length > 0) {
        await cache.set(key, fires, 3600);
      }
      return fires;
    },
    cacheStats() {
      return cache.stats();
    },
  };
}
