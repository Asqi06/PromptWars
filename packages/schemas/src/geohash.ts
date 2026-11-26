import { z } from 'zod';

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export const Geohash5Schema = z
  .string()
  .regex(/^[0-9bcdefghjkmnpqrstuvwxyz]{5}$/, 'Must be a valid 5-character coarse geohash');

export type Geohash5 = z.infer<typeof Geohash5Schema>;

/**
 * Encodes latitude/longitude into a precision-5 geohash (~4.9km x 4.9km cell).
 * Exact GPS coordinates are never stored persistently.
 */
export function encodeGeohash5(lat: number, lon: number): Geohash5 {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('Latitude and longitude must be finite numbers');
  }
  const clampedLat = Math.max(-90, Math.min(90, lat));
  const clampedLon = Math.max(-180, Math.min(180, lon));

  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let isEven = true;
  let bit = 0;
  let ch = 0;
  let hash = '';

  while (hash.length < 5) {
    if (isEven) {
      const mid = (lonMin + lonMax) / 2;
      if (clampedLon >= mid) {
        ch |= 1 << (4 - bit);
        lonMin = mid;
      } else {
        lonMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (clampedLat >= mid) {
        ch |= 1 << (4 - bit);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }

    isEven = !isEven;
    if (bit < 4) {
      bit++;
    } else {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

/**
 * Decodes a precision-5 geohash into the cell's approximate centre coordinates.
 */
export function decodeGeohash5(hash: string): { lat: number; lon: number } {
  const parsed = Geohash5Schema.parse(hash.toLowerCase());
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;
  let isEven = true;

  for (const char of parsed) {
    const idx = BASE32.indexOf(char);
    for (let mask = 16; mask >= 1; mask >>= 1) {
      if (isEven) {
        const mid = (lonMin + lonMax) / 2;
        if ((idx & mask) !== 0) {
          lonMin = mid;
        } else {
          lonMax = mid;
        }
      } else {
        const mid = (latMin + latMax) / 2;
        if ((idx & mask) !== 0) {
          latMin = mid;
        } else {
          latMax = mid;
        }
      }
      isEven = !isEven;
    }
  }

  return {
    lat: Number(((latMin + latMax) / 2).toFixed(4)),
    lon: Number(((lonMin + lonMax) / 2).toFixed(4)),
  };
}
