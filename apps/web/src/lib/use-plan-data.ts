'use client';

import { useEffect, useState } from 'react';
import type { AirForecast, AirNow, FamilyProfile, FireHotspot, RoomProfile } from '@saanssaathi/schemas';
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
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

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
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profile, room, includeCigaretteAnalogy]);

  return { data, loading, offlineFallback };
}
