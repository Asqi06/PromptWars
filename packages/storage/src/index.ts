import { createMemoryFileCircleStore } from './memory-file-store.js';
import { createSupabaseCircleStore } from './supabase-store.js';
import type { CircleStore } from './types.js';

export * from './types.js';
export * from './memory-file-store.js';
export * from './supabase-store.js';

export function createCircleStore(opts?: {
  filePath?: string;
  seedDemoCircles?: boolean;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}): CircleStore {
  if (opts?.supabaseUrl && opts?.supabaseAnonKey) {
    return createSupabaseCircleStore({
      supabaseUrl: opts.supabaseUrl,
      supabaseAnonKey: opts.supabaseAnonKey,
    });
  }
  return createMemoryFileCircleStore({
    filePath: opts?.filePath,
    seedDemoCircles: opts?.seedDemoCircles,
  });
}
