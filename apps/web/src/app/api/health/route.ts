import { NextResponse } from 'next/server';
import { getServerRuntime } from '@/lib/server-runtime';

export async function GET() {
  const { airProvider, llmProvider } = getServerRuntime();

  return NextResponse.json(
    {
      status: 'ok',
      service: 'saanssaathi',
      timestamp: new Date().toISOString(),
      providers: {
        openMeteo: 'enabled_free',
        openAqConfigured: Boolean(process.env.OPENAQ_API_KEY),
        nasaFirmsConfigured: Boolean(process.env.NASA_FIRMS_KEY),
        geminiConfigured: Boolean(llmProvider),
        geminiPrimaryModel: process.env.GEMINI_PRIMARY_MODEL ?? 'gemini-4-hydrogen',
        geminiVisionModel: process.env.GEMINI_VISION_MODEL ?? 'gemini-3.5-flash-lite',
        supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
        upstashConfigured: Boolean(
          process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
        ),
      },
      engine: {
        deterministicPhysics: true,
        benchmark: 'WHO Air Quality Guidelines 2021 (15 ug/m3 24h PM2.5)',
        cacheStats: airProvider.cacheStats(),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
