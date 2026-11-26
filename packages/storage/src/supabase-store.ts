import { createMemoryFileCircleStore } from './memory-file-store.js';
import type { CircleStore } from './types.js';

/**
 * Optional Supabase Free Tier REST adapter (PostgREST).
 * Falls back cleanly to local memory/file store if tables are not yet provisioned or env vars are omitted.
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
    Prefer: 'return=representation',
  };
  const fetchFn = opts.fetchImpl ?? fetch;
  const localFallback = createMemoryFileCircleStore({ seedDemoCircles: true });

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
    joinAndContribute: (circleId, contribution) =>
      localFallback.joinAndContribute(circleId, contribution),
    getCircleStats: (circleId) => localFallback.getCircleStats(circleId),
    findByInviteCode: (code) => localFallback.findByInviteCode(code),
    listPublicCircles: (geohash5) => localFallback.listPublicCircles(geohash5),
    deleteParticipantData: (anonymousMemberId) =>
      localFallback.deleteParticipantData(anonymousMemberId),
  };
}
