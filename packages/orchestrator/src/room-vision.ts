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
      notes: ['No valid image payload supplied — adjust Room Doctor controls directly below.'],
      source: 'fallback',
    };
  }

  if (llm?.analyzeRoomImage) {
    try {
      const res = await llm.analyzeRoomImage(imageBase64, mimeType);
      return { ...res, source: 'gemini_vision' };
    } catch {
      return {
        detected: {},
        notes: [
          'Gemini Vision temporarily unavailable or rate-limited — please verify your room settings manually below.',
        ],
        source: 'fallback',
      };
    }
  }

  // Honest transparency: never pretend to have analysed an image when GEMINI_API_KEY is not configured
  return {
    detected: {},
    notes: [
      'Live Photo Room Scan requires a free Google AI Studio GEMINI_API_KEY in .env.local (aistudio.google.com/apikey). Your room sliders below work 100% live right now without an API key.',
    ],
    source: 'fallback',
  };
}
