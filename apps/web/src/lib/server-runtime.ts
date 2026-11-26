import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createGeminiProvider, type LlmProvider } from '@saanssaathi/orchestrator';
import {
  createCacheAdapter,
  createCompositeAirProvider,
  type CompositeAirProvider,
} from '@saanssaathi/providers';
import { createCircleStore, type CircleStore } from '@saanssaathi/storage';

interface RuntimeSingletons {
  airProvider: CompositeAirProvider;
  circleStore: CircleStore;
  llmProvider?: LlmProvider;
}

const globalForRuntime = globalThis as unknown as {
  __saansSaathiRuntime?: RuntimeSingletons;
};

export function resetServerRuntime(): void {
  globalForRuntime.__saansSaathiRuntime = undefined;
}

export function getServerRuntime(): RuntimeSingletons {
  if (!globalForRuntime.__saansSaathiRuntime) {
    const cache = createCacheAdapter({
      upstashUrl: process.env.UPSTASH_REDIS_REST_URL,
      upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
    const airProvider = createCompositeAirProvider({
      cache,
      openAqKey: process.env.OPENAQ_API_KEY,
      firmsKey: process.env.NASA_FIRMS_KEY,
    });

    const storePath = process.env.VERCEL
      ? join(tmpdir(), 'saanssaathi-circles.json')
      : join(process.cwd(), '.saanssaathi-data', 'circles.json');

    const circleStore = createCircleStore({
      filePath: storePath,
      seedDemoCircles: true,
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
    });

    const llmProvider = createGeminiProvider({
      apiKey: process.env.GEMINI_API_KEY,
      primaryModel: process.env.GEMINI_PRIMARY_MODEL,
      visionModel: process.env.GEMINI_VISION_MODEL,
    });

    globalForRuntime.__saansSaathiRuntime = {
      airProvider,
      circleStore,
      llmProvider,
    };
  }
  return globalForRuntime.__saansSaathiRuntime;
}
