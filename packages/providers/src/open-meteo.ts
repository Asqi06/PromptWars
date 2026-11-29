import {
  AirForecastSchema,
  AirNowSchema,
  decodeGeohash5,
  encodeGeohash5,
  type AirForecast,
  type AirNow,
  type HourlyAirPoint,
} from '@saanssaathi/schemas';
import type { AirProvider, GeocodeResult } from './types.js';

interface OpenMeteoAqPayload {
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
  };
}

interface OpenMeteoWeatherPayload {
  hourly?: {
    time?: string[];
    wind_speed_10m?: Array<number | null>;
    boundary_layer_height?: Array<number | null>;
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
  };
}

function extractHourOfDay(iso: string, fallbackIndex: number): number {
  const match = /T(\d{2}):/.exec(iso);
  if (match && match[1]) {
    const h = Number(match[1]);
    if (h >= 0 && h <= 23) return h;
  }
  return fallbackIndex % 24;
}

/**
 * 100% free, zero-API-key Open-Meteo Air Quality + Weather provider.
 */
export function createOpenMeteoProvider(fetchImpl: typeof fetch = fetch): AirProvider {
  async function fetchForecast(geohash5: string, hours: number): Promise<AirForecast> {
    const { lat, lon } = decodeGeohash5(geohash5);
    const clampedHours = Math.max(1, Math.min(72, Math.round(hours)));
    const forecastDays = Math.ceil(clampedHours / 24) + 1;

    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=pm2_5,pm10,nitrogen_dioxide,ozone&forecast_days=${forecastDays}&timezone=auto`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=wind_speed_10m,boundary_layer_height,temperature_2m,relative_humidity_2m&forecast_days=${forecastDays}&timezone=auto`;

    const [aqRes, wxRes] = await Promise.all([
      fetchImpl(aqUrl, { signal: AbortSignal.timeout(3500) }),
      fetchImpl(wxUrl, { signal: AbortSignal.timeout(3500) }),
    ]);

    if (!aqRes.ok) {
      throw new Error(`Open-Meteo Air Quality HTTP ${aqRes.status}`);
    }

    const aqJson = (await aqRes.json()) as OpenMeteoAqPayload;
    const wxJson = wxRes.ok ? ((await wxRes.json()) as OpenMeteoWeatherPayload) : {};

    const times = aqJson.hourly?.time ?? [];
    const pm25Arr = aqJson.hourly?.pm2_5 ?? [];
    const pm10Arr = aqJson.hourly?.pm10 ?? [];
    const no2Arr = aqJson.hourly?.nitrogen_dioxide ?? [];
    const o3Arr = aqJson.hourly?.ozone ?? [];
    const windArr = wxJson.hourly?.wind_speed_10m ?? [];
    const blhArr = wxJson.hourly?.boundary_layer_height ?? [];
    const tempArr = wxJson.hourly?.temperature_2m ?? [];
    const humArr = wxJson.hourly?.relative_humidity_2m ?? [];

    if (times.length === 0) {
      throw new Error('Open-Meteo returned empty hourly timeline');
    }

    const hourly: HourlyAirPoint[] = times.slice(0, clampedHours).map((ts, idx) => {
      const pm10Val = pm10Arr[idx];
      const no2Val = no2Arr[idx];
      const o3Val = o3Arr[idx];
      const tempVal = tempArr[idx];
      const humVal = humArr[idx];
      return {
        timestamp: ts,
        hourOfDay: extractHourOfDay(ts, idx),
        pm25: Math.max(0, Number(pm25Arr[idx] ?? 0)),
        pm10: pm10Val !== null && pm10Val !== undefined ? Math.max(0, Number(pm10Val)) : undefined,
        no2: no2Val !== null && no2Val !== undefined ? Math.max(0, Number(no2Val)) : undefined,
        o3: o3Val !== null && o3Val !== undefined ? Math.max(0, Number(o3Val)) : undefined,
        windSpeedKmh: Math.max(0, Number(windArr[idx] ?? 5)),
        boundaryLayerHeightM: Math.max(20, Math.min(6000, Number(blhArr[idx] ?? 450))),
        temperatureC: tempVal !== null && tempVal !== undefined ? Number(tempVal) : undefined,
        humidityPct:
          humVal !== null && humVal !== undefined
            ? Math.max(0, Math.min(100, Number(humVal)))
            : undefined,
      };
    });

    return AirForecastSchema.parse({
      geohash5,
      generatedAt: new Date().toISOString(),
      provider: 'open-meteo',
      sourceQuality: 'live',
      hourly,
    });
  }

  return {
    name: 'open-meteo',
    getForecast: fetchForecast,
    async getAirNow(geohash5: string): Promise<AirNow> {
      const fc = await fetchForecast(geohash5, 24);
      const currentHour = new Date().getHours();
      const point = fc.hourly.find((p) => p.hourOfDay === currentHour) ?? fc.hourly[0]!;
      return AirNowSchema.parse({
        geohash5,
        observedAt: point.timestamp,
        pm25: point.pm25,
        pm10: point.pm10,
        no2: point.no2,
        o3: point.o3,
        windSpeedKmh: point.windSpeedKmh,
        boundaryLayerHeightM: point.boundaryLayerHeightM,
        provider: fc.provider,
        sourceQuality: fc.sourceQuality,
      });
    },
  };
}

/**
 * Free zero-API-key Open-Meteo Geocoding lookup returning ONLY coarse geohash-5.
 */
export async function geocodePlace(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return [];
  const payload = (await res.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  return (payload.results ?? []).map((item) => ({
    name: item.name,
    admin1: item.admin1,
    country: item.country ?? 'India',
    geohash5: encodeGeohash5(item.latitude, item.longitude),
  }));
}
