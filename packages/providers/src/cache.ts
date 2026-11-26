import type { CacheAdapter } from './types.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Free zero-setup in-memory LRU cache, optionally backed by Upstash Redis REST Free Tier.
 */
export function createCacheAdapter(opts?: {
  maxEntries?: number;
  upstashUrl?: string;
  upstashToken?: string;
  fetchImpl?: typeof fetch;
}): CacheAdapter {
  const maxEntries = opts?.maxEntries ?? 500;
  const store = new Map<string, CacheEntry<unknown>>();
  let hits = 0;
  let misses = 0;
  const fetchFn = opts?.fetchImpl ?? fetch;
  const useUpstash = Boolean(opts?.upstashUrl && opts?.upstashToken);

  return {
    async get<T>(key: string): Promise<T | null> {
      const local = store.get(key);
      if (local && local.expiresAt > Date.now()) {
        // Refresh LRU order
        store.delete(key);
        store.set(key, local);
        hits++;
        return local.value as T;
      }
      if (local) {
        store.delete(key);
      }

      if (useUpstash && opts?.upstashUrl && opts?.upstashToken) {
        try {
          const res = await fetchFn(
            `${opts.upstashUrl.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`,
            {
              headers: { Authorization: `Bearer ${opts.upstashToken}` },
              signal: AbortSignal.timeout(2500),
            },
          );
          if (res.ok) {
            const json = (await res.json()) as { result?: string | null };
            if (json.result) {
              const parsed = JSON.parse(json.result) as T;
              store.set(key, { value: parsed, expiresAt: Date.now() + 60_000 });
              hits++;
              return parsed;
            }
          }
        } catch {
          // Non-fatal: fall through to miss
        }
      }

      misses++;
      return null;
    },

    async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
      if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) store.delete(oldestKey);
      }
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });

      if (useUpstash && opts?.upstashUrl && opts?.upstashToken) {
        try {
          await fetchFn(
            `${opts.upstashUrl.replace(/\/$/, '')}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(value))}?EX=${Math.max(30, Math.round(ttlSeconds))}`,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${opts.upstashToken}` },
              signal: AbortSignal.timeout(2500),
            },
          );
        } catch {
          // Non-fatal
        }
      }
    },

    stats() {
      const total = hits + misses;
      return {
        hits,
        misses,
        hitRate: total > 0 ? Number((hits / total).toFixed(3)) : 0,
      };
    },
  };
}
