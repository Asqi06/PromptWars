import type { AirForecast, AirNow, FireHotspot } from '@saanssaathi/schemas';

export interface AirProvider {
  name: string;
  getAirNow(geohash5: string): Promise<AirNow>;
  getForecast(geohash5: string, hours: number): Promise<AirForecast>;
}

export interface CacheAdapter {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  stats(): { hits: number; misses: number; hitRate: number };
}

export interface GeocodeResult {
  name: string;
  admin1?: string;
  country: string;
  geohash5: string;
}

export interface CompositeAirProvider extends AirProvider {
  getNearbyFires(geohash5: string): Promise<FireHotspot[]>;
  cacheStats(): { hits: number; misses: number; hitRate: number };
}
