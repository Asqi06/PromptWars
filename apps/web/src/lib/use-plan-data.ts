'use client';

import { useEffect, useState } from 'react';
import type {
  AirForecast,
  AirNow,
  FamilyProfile,
  FireHotspot,
  RoomProfile,
} from '@saanssaathi/schemas';
import type { ExposureSummary, SmogDayPlan } from '@saanssaathi/engine';
import { loadLastPlanSnapshot, saveLastPlanSnapshot } from './profile-store';

export interface PlanBundle {
  airNow: AirNow;
  forecast: AirForecast;
  fires: FireHotspot[];
  exposure: ExposureSummary;
  plan: SmogDayPlan;
}

export function usePlanData(
  profile: FamilyProfile,
  room: RoomProfile,
  includeCigaretteAnalogy = false,
) {
  const [data, setData] = useState<PlanBundle | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = useState(false);

  const requestKey = `${profile.geohash5}:${profile.members.length}:${room.areaM2}:${room.cadrM3h}:${includeCigaretteAnalogy}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;

    fetch('/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile, room, includeCigaretteAnalogy }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<PlanBundle>;
      })
      .then((bundle) => {
        if (!active) return;
        setData(bundle);
        setOfflineFallback(false);
        saveLastPlanSnapshot(bundle);
      })
      .catch(() => {
        if (!active) return;
        const cached = loadLastPlanSnapshot<PlanBundle>();
        if (cached) {
          setData(cached);
          setOfflineFallback(true);
        }
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [profile, room, includeCigaretteAnalogy, requestKey]);

  return { data, loading, offlineFallback };
}

/**
 * Fetches only the geohash forecast (GET /api/air) so interactive sliders in Room Doctor & Swaps
 * recalculate instantaneously via client-side @saanssaathi/engine without firing redundant /api/plan calls.
 */
export function useForecastData(geohash5: string) {
  const [forecast, setForecast] = useState<AirForecast | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/air?geohash=${encodeURIComponent(geohash5)}&hours=24`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ forecast: AirForecast }>;
      })
      .then((payload) => {
        if (active && payload.forecast) setForecast(payload.forecast);
      })
      .catch(() => {
        if (!active) return;
        const cached = loadLastPlanSnapshot<PlanBundle>();
        if (cached?.forecast) setForecast(cached.forecast);
      });
    return () => {
      active = false;
    };
  }, [geohash5]);

  return { forecast };
}
