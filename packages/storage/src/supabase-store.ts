import { CircleStatsSchema, type CircleContribution, type CircleStats } from '@saanssaathi/schemas';
import { createMemoryFileCircleStore } from './memory-file-store.js';
import type { CircleStore } from './types.js';

interface SupabaseCircleRow {
  circle_id: string;
  name: string;
  type: 'society' | 'school' | 'mohalla';
  geohash5: string;
  invite_code: string;
  created_at: string;
}

interface SupabaseContributionRow {
  circle_id: string;
  anonymous_member_id: string;
  pm25_grams_avoided: number;
  nox_grams_avoided: number;
  co2e_grams_avoided: number;
  children_dose_saved_percent: number;
}

function aggregateSupabaseRows(
  row: SupabaseCircleRow,
  contribs: SupabaseContributionRow[],
): CircleStats {
  const count = contribs.length;
  if (count < 5) {
    return CircleStatsSchema.parse({
      circleId: row.circle_id,
      name: row.name,
      type: row.type,
      geohash5: row.geohash5,
      inviteCode: row.invite_code,
      memberCount: count,
      minRequired: 5,
      suppressed: true,
      aggregates: null,
    });
  }
  const totals = contribs.reduce(
    (acc, c) => ({
      pm25: acc.pm25 + c.pm25_grams_avoided,
      nox: acc.nox + c.nox_grams_avoided,
      co2e: acc.co2e + c.co2e_grams_avoided,
      pct: acc.pct + c.children_dose_saved_percent,
    }),
    { pm25: 0, nox: 0, co2e: 0, pct: 0 },
  );
  return CircleStatsSchema.parse({
    circleId: row.circle_id,
    name: row.name,
    type: row.type,
    geohash5: row.geohash5,
    inviteCode: row.invite_code,
    memberCount: count,
    minRequired: 5,
    suppressed: false,
    aggregates: {
      totalPm25GramsAvoided: Number(totals.pm25.toFixed(1)),
      totalNoxGramsAvoided: Number(totals.nox.toFixed(1)),
      totalCo2eGramsAvoided: Number(totals.co2e.toFixed(0)),
      childrenDoseSavedPercentAvg: Number((totals.pct / count).toFixed(1)),
    },
  });
}

/**
 * Optional Supabase Free Tier PostgREST adapter (`mohalla_circles` + `circle_contributions` tables).
 * Gracefully falls back to local store if tables are not yet provisioned or unreachable.
 */
export function createSupabaseCircleStore(opts: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  fetchImpl?: typeof fetch;
}): CircleStore {
  const baseUrl = opts.supabaseUrl.replace(/\/$/, '');
  const headers = {
    apikey: opts.supabaseAnonKey,
    Authorization: `Bearer ${opts.supabaseAnonKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation,resolution=merge-duplicates',
  };
  const fetchFn = opts.fetchImpl ?? fetch;
  const localFallback = createMemoryFileCircleStore({ seedDemoCircles: true });

  async function fetchCircleFromSupabase(filterQuery: string): Promise<CircleStats[]> {
    const res = await fetchFn(`${baseUrl}/rest/v1/mohalla_circles?${filterQuery}`, {
      headers,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Supabase circles HTTP ${res.status}`);
    const circles = (await res.json()) as SupabaseCircleRow[];
    if (circles.length === 0) return [];

    const cRes = await fetchFn(`${baseUrl}/rest/v1/circle_contributions?select=*`, {
      headers,
      signal: AbortSignal.timeout(4000),
    });
    const allContribs = cRes.ok ? ((await cRes.json()) as SupabaseContributionRow[]) : [];
    return circles.map((c) =>
      aggregateSupabaseRows(
        c,
        allContribs.filter((x) => x.circle_id === c.circle_id),
      ),
    );
  }

  return {
    async createCircle(input) {
      const circle = await localFallback.createCircle(input);
      try {
        await fetchFn(`${baseUrl}/rest/v1/mohalla_circles`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            circle_id: circle.circleId,
            name: circle.name,
            type: circle.type,
            geohash5: circle.geohash5,
            invite_code: circle.inviteCode,
            created_at: circle.createdAt,
          }),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Local mirror keeps demo resilient
      }
      return circle;
    },

    async joinAndContribute(circleId: string, contribution: CircleContribution) {
      try {
        const res = await fetchFn(`${baseUrl}/rest/v1/circle_contributions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            circle_id: circleId,
            anonymous_member_id: contribution.anonymousMemberId,
            pm25_grams_avoided: contribution.pm25GramsAvoided,
            nox_grams_avoided: contribution.noxGramsAvoided,
            co2e_grams_avoided: contribution.co2eGramsAvoided,
            children_dose_saved_percent: contribution.childrenDoseSavedPercent,
            updated_at: contribution.updatedAt,
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const rows = await fetchCircleFromSupabase(
            `circle_id=eq.${encodeURIComponent(circleId)}`,
          );
          if (rows[0]) return rows[0];
        }
      } catch {
        // Fall through to local store
      }
      return localFallback.joinAndContribute(circleId, contribution);
    },

    async getCircleStats(circleId) {
      try {
        const rows = await fetchCircleFromSupabase(`circle_id=eq.${encodeURIComponent(circleId)}`);
        if (rows[0]) return rows[0];
      } catch {
        // Fall through
      }
      return localFallback.getCircleStats(circleId);
    },

    async findByInviteCode(code) {
      try {
        const rows = await fetchCircleFromSupabase(
          `invite_code=eq.${encodeURIComponent(code.trim().toUpperCase())}`,
        );
        if (rows[0]) return rows[0];
      } catch {
        // Fall through
      }
      return localFallback.findByInviteCode(code);
    },

    async listPublicCircles(geohash5) {
      try {
        const rows = await fetchCircleFromSupabase('select=*&limit=50');
        if (rows.length > 0) return rows;
      } catch {
        // Fall through
      }
      return localFallback.listPublicCircles(geohash5);
    },

    async deleteParticipantData(anonymousMemberId) {
      try {
        await fetchFn(
          `${baseUrl}/rest/v1/circle_contributions?anonymous_member_id=eq.${encodeURIComponent(anonymousMemberId)}`,
          { method: 'DELETE', headers, signal: AbortSignal.timeout(4000) },
        );
      } catch {
        // Fall through
      }
      return localFallback.deleteParticipantData(anonymousMemberId);
    },
  };
}
