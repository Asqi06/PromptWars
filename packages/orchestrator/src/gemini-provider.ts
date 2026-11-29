import { GoogleGenAI } from '@google/genai';
import type { RoomProfile } from '@saanssaathi/schemas';
import { ROOM_VISION_PROMPT_V1 } from './prompts.js';
import { GEMINI_TOOL_DECLARATIONS, executeReadOnlyTool, type ToolRuntimeContext } from './tools.js';

export interface LlmTurnInput {
  systemInstruction: string;
  userPrompt: string;
  toolContext: ToolRuntimeContext;
}

export interface LlmTurnOutput {
  rawJson: string;
  toolOutputs: unknown[];
  toolsInvoked?: string[];
  model: string;
}

export interface LlmProvider {
  generateStructuredWithTools(input: LlmTurnInput): Promise<LlmTurnOutput>;
  analyzeRoomImage?(
    imageBase64: string,
    mimeType: string,
  ): Promise<{ detected: Partial<RoomProfile>; notes: string[] }>;
}

const COPILOT_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    mode: {
      type: 'string',
      enum: ['normal', 'emergency_red_flag', 'out_of_scope', 'fallback_deterministic'],
    },
    language: { type: 'string', enum: ['en', 'hi', 'gu', 'bn', 'pa', 'ur'] },
    summary: { type: 'string' },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
          timeWindow: { type: 'string' },
        },
        required: ['title', 'detail'],
      },
    },
    impact_receipt: {
      type: ['object', 'null'],
      properties: {
        id: { type: 'string' },
        whatChanged: { type: 'string' },
        impactHeadline: { type: 'string' },
        deltaPercent: {
          type: 'object',
          properties: { p10: { type: 'number' }, p50: { type: 'number' }, p90: { type: 'number' } },
          required: ['p10', 'p50', 'p90'],
        },
        deltaDoseUg: {
          type: 'object',
          properties: { p10: { type: 'number' }, p50: { type: 'number' }, p90: { type: 'number' } },
          required: ['p10', 'p50', 'p90'],
        },
        assumptions: { type: 'array', items: { type: 'string' } },
        confidence: { type: 'string', enum: ['High', 'Medium', 'Low'] },
        sources: {
          type: 'array',
          items: {
            type: 'object',
            properties: { label: { type: 'string' }, url: { type: 'string' } },
            required: ['label', 'url'],
          },
        },
        disclaimer: { type: 'string' },
      },
      required: [
        'id',
        'whatChanged',
        'impactHeadline',
        'deltaPercent',
        'deltaDoseUg',
        'assumptions',
        'confidence',
        'sources',
        'disclaimer',
      ],
    },
    confidence: { type: 'string', enum: ['High', 'Medium', 'Low'] },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: { label: { type: 'string' }, url: { type: 'string' } },
        required: ['label', 'url'],
      },
    },
  },
  required: ['mode', 'language', 'summary', 'actions', 'confidence', 'sources'],
};

/**
 * Provider wrapping @google/genai >=3.5.0 Interactions API on Google AI Studio Free Tier.
 * Uses gemini-4-hydrogen (primary) and gemini-3.5-flash-lite (vision).
 */
export function createGeminiProvider(opts?: {
  apiKey?: string;
  primaryModel?: string;
  visionModel?: string;
}): LlmProvider | undefined {
  const apiKey = opts?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) return undefined;

  const primaryModel =
    opts?.primaryModel ?? process.env.GEMINI_PRIMARY_MODEL ?? 'gemini-4-hydrogen';
  const visionModel =
    opts?.visionModel ?? process.env.GEMINI_VISION_MODEL ?? 'gemini-3.5-flash-lite';
  const textModelChain = Array.from(
    new Set([primaryModel, 'gemini-4-hydrogen', 'gemini-3.5-flash-lite']),
  );
  const visionModelChain = Array.from(
    new Set([visionModel, 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']),
  );
  const ai = new GoogleGenAI({ apiKey });

  async function runTextWithModel(modelName: string, input: LlmTurnInput): Promise<LlmTurnOutput> {
    const toolOutputs: unknown[] = [];
    const toolsInvoked: string[] = [];

    let response = await ai.interactions.create({
      model: modelName,
      system_instruction: input.systemInstruction,
      input: input.userPrompt,
      tools: GEMINI_TOOL_DECLARATIONS,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: COPILOT_RESPONSE_JSON_SCHEMA,
      },
      generation_config: {
        max_output_tokens: 900,
        temperature: 0.2,
      },
    });

    // Bounded read-only tool loop (max 4 rounds)
    for (let round = 0; round < 4; round++) {
      const steps = response.steps ?? [];
      const functionCalls = steps.filter(
        (step): step is Extract<(typeof steps)[number], { type: 'function_call' }> =>
          step.type === 'function_call',
      );
      if (functionCalls.length === 0) break;

      const resultsPayload = [];
      for (const call of functionCalls) {
        const callName = call.name;
        const callArgs = (call.arguments ?? {}) as Record<string, unknown>;
        const result = await executeReadOnlyTool(callName, callArgs, input.toolContext);
        toolOutputs.push(result);
        toolsInvoked.push(callName);
        resultsPayload.push({
          type: 'function_result' as const,
          name: callName,
          call_id: call.id,
          result: JSON.stringify(result),
        });
      }

      response = await ai.interactions.create({
        model: modelName,
        previous_interaction_id: response.id,
        system_instruction: input.systemInstruction,
        tools: GEMINI_TOOL_DECLARATIONS,
        input: resultsPayload,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COPILOT_RESPONSE_JSON_SCHEMA,
        },
        generation_config: {
          max_output_tokens: 900,
          temperature: 0.2,
        },
      });
    }

    return {
      rawJson: response.output_text ?? '',
      toolOutputs,
      toolsInvoked,
      model: modelName,
    };
  }

  return {
    async generateStructuredWithTools(input: LlmTurnInput): Promise<LlmTurnOutput> {
      let lastError: unknown;
      for (const modelName of textModelChain) {
        try {
          return await runTextWithModel(modelName, input);
        } catch (err) {
          lastError = err;
        }
      }
      throw lastError ?? new Error('All Gemini models failed');
    },

    async analyzeRoomImage(
      imageBase64: string,
      mimeType: string,
    ): Promise<{ detected: Partial<RoomProfile>; notes: string[] }> {
      let responseText = '';
      let lastError: unknown;
      for (const modelName of visionModelChain) {
        try {
          const response = await ai.interactions.create({
            model: modelName,
            system_instruction: ROOM_VISION_PROMPT_V1,
            input: [
              {
                type: 'text',
                text: 'Inspect this room/kitchen photo for indoor air-quality factors and return JSON.',
              },
              {
                type: 'image',
                data: imageBase64,
                mime_type: mimeType,
              },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  cookingFuel: { type: ['string', 'null'] },
                  hasExhaustFan: { type: ['boolean', 'null'] },
                  purifierPresent: { type: 'boolean' },
                  usesIncenseOrCoil: { type: 'boolean' },
                  leakiness: { type: 'string', enum: ['tight', 'average', 'leaky'] },
                  notes: { type: 'array', items: { type: 'string' } },
                },
                required: ['notes'],
              },
            },
            generation_config: { max_output_tokens: 400, temperature: 0.1 },
          });
          responseText = response.output_text ?? '{}';
          lastError = undefined;
          break;
        } catch (err) {
          lastError = err;
        }
      }
      if (lastError && !responseText) {
        throw lastError;
      }

      const parsed = JSON.parse(responseText || '{}') as {
        cookingFuel?: 'induction' | 'lpg' | 'biomass' | null;
        hasExhaustFan?: boolean | null;
        purifierPresent?: boolean;
        usesIncenseOrCoil?: boolean;
        leakiness?: 'tight' | 'average' | 'leaky';
        notes?: string[];
      };

      const detected: Partial<RoomProfile> = {};
      if (parsed.cookingFuel && ['induction', 'lpg', 'biomass'].includes(parsed.cookingFuel)) {
        detected.cookingFuel = parsed.cookingFuel;
      }
      if (typeof parsed.hasExhaustFan === 'boolean') {
        detected.hasExhaustFan = parsed.hasExhaustFan;
      }
      if (typeof parsed.usesIncenseOrCoil === 'boolean') {
        detected.usesIncenseOrCoil = parsed.usesIncenseOrCoil;
      }
      if (parsed.leakiness) {
        detected.leakiness = parsed.leakiness;
      }
      if (parsed.purifierPresent === false) {
        detected.purifierId = 'none';
        detected.cadrM3h = 0;
      }
      return {
        detected,
        notes: parsed.notes ?? ['Photo scanned for indoor air quality cues.'],
      };
    },
  };
}
