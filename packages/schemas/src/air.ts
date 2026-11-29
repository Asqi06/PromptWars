import { z } from 'zod';
import { Geohash5Schema } from './geohash.js';

export const SourceQualitySchema = z.enum(['live', 'cached', 'estimated']);
export type SourceQuality = z.infer<typeof SourceQualitySchema>;

export const HourlyAirPointSchema = z.object({
  timestamp: z.string().min(1),
  hourOfDay: z.number().int().min(0).max(23),
  pm25: z.number().min(0).max(2500),
  pm10: z.number().min(0).max(5000).optional(),
  no2: z.number().min(0).max(2000).optional(),
  o3: z.number().min(0).max(2000).optional(),
  windSpeedKmh: z.number().min(0).max(250).default(5),
  boundaryLayerHeightM: z.number().min(20).max(6000).default(450),
  temperatureC: z.number().min(-40).max(60).optional(),
  humidityPct: z.number().min(0).max(100).optional(),
});
export type HourlyAirPoint = z.infer<typeof HourlyAirPointSchema>;

export const AirNowSchema = z.object({
  geohash5: Geohash5Schema,
  observedAt: z.string().min(1),
  pm25: z.number().min(0).max(2500),
  pm10: z.number().min(0).max(5000).optional(),
  no2: z.number().min(0).max(2000).optional(),
  o3: z.number().min(0).max(2000).optional(),
  windSpeedKmh: z.number().min(0).max(250).default(5),
  boundaryLayerHeightM: z.number().min(20).max(6000).default(450),
  temperatureC: z.number().min(-40).max(60).optional(),
  humidityPct: z.number().min(0).max(100).optional(),
  provider: z.string().min(1),
  sourceQuality: SourceQualitySchema,
});
export type AirNow = z.infer<typeof AirNowSchema>;

export const AirForecastSchema = z.object({
  geohash5: Geohash5Schema,
  generatedAt: z.string().min(1),
  provider: z.string().min(1),
  sourceQuality: SourceQualitySchema,
  hourly: z.array(HourlyAirPointSchema).min(1).max(72),
});
export type AirForecast = z.infer<typeof AirForecastSchema>;

export const FireHotspotSchema = z.object({
  id: z.string().min(1),
  distanceKm: z.number().min(0),
  bearing: z.enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']),
  frpMw: z.number().min(0),
  detectedAt: z.string().min(1),
});
export type FireHotspot = z.infer<typeof FireHotspotSchema>;
