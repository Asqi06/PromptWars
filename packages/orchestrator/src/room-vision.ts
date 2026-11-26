import type { RoomProfile } from '@saanssaathi/schemas';
import type { LlmProvider } from './gemini-provider.js';

export async function scanRoomPhoto(
  imageBase64: string,
  mimeType: string,
  llm?: LlmProvider,
): Promise<{
  detected: Partial<RoomProfile>;
  notes: string[];
  source: 'gemini_vision' | 'fallback';
}> {
  if (!imageBase64 || imageBase64.length < 32) {
    return {
      detected: {},
      notes: ['No valid image payload supplied — adjust Room Doctor sliders manually.'],
      source: 'fallback',
    };
  }

  if (llm?.analyzeRoomImage) {
    try {
      const res = await llm.analyzeRoomImage(imageBase64, mimeType);
      return { ...res, source: 'gemini_vision' };
    } catch {
      // Fall through cleanly
    }
  }

  // Deterministic free fallback when GEMINI_API_KEY is not configured
  return {
    detected: {
      leakiness: 'average',
      hasExhaustFan: false,
      cookingFuel: 'lpg',
    },
    notes: [
      'Photo received (offline/no-API-key preview mode). Pre-filled typical Indian urban flat defaults: LPG cooking, average window leakiness, exhaust fan off — please verify and adjust below.',
    ],
    source: 'fallback',
  };
}
