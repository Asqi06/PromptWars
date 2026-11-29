import {
  CopilotResponseSchema,
  type CopilotRequest,
  type CopilotResponse,
} from '@saanssaathi/schemas';
import { BENCHMARKS } from '@saanssaathi/engine';
import type { AirProvider } from '@saanssaathi/providers';
import { buildDeterministicFallbackResponse } from './fallback.js';
import type { LlmProvider } from './gemini-provider.js';
import { SYSTEM_PROMPT_V1, getFewShotForLanguage } from './prompts.js';
import { detectMedicalRedFlag, detectPromptInjectionOrOutOfScope } from './safety.js';
import type { CircleReader } from './tools.js';
import { validateNumericFaithfulness } from './validator.js';

export interface OrchestratorDeps {
  airProvider: AirProvider;
  llmProvider?: LlmProvider;
  circleReader?: CircleReader;
}

function buildDelimitedUserPrompt(request: CopilotRequest, correctionHint?: string): string {
  const fewShot = getFewShotForLanguage(request.language);
  const safeMembers = request.profile.members.map((m) => ({
    name: m.name,
    ageGroup: m.ageGroup,
    sensitivity: m.sensitivity,
  }));
  const historyBlock =
    request.history && request.history.length > 0
      ? [
          '<CONVERSATION_HISTORY>',
          ...request.history.slice(-6).map((t) => `${t.role.toUpperCase()}: ${t.text}`),
          '</CONVERSATION_HISTORY>',
        ].join('\n')
      : '';

  return [
    `Requested Language: ${request.language}`,
    `Coarse Geohash-5: ${request.profile.geohash5} (${request.profile.cityLabel})`,
    `Family Members: ${JSON.stringify(safeMembers)}`,
    `Example Style (${request.language}): "${fewShot.assistantSummary}"`,
    'Call the read-only tools first, then produce JSON using ONLY tool numbers.',
    historyBlock,
    '<USER_MESSAGE>',
    request.message,
    '</USER_MESSAGE>',
    correctionHint ? `\nCORRECTION REQUIRED: ${correctionHint}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function runCopilot(
  request: CopilotRequest,
  deps: OrchestratorDeps,
): Promise<CopilotResponse> {
  // 1. Hard-coded medical red-flag check ALWAYS executes before any LLM call
  const redFlag = detectMedicalRedFlag(request.message, request.language);
  if (redFlag.isRedFlag && redFlag.alert) {
    return CopilotResponseSchema.parse({
      mode: 'emergency_red_flag',
      language: request.language,
      summary: redFlag.alert.headline,
      actions: redFlag.alert.immediateSteps.map((step, i) => ({
        title: `Step ${i + 1}`,
        detail: step,
      })),
      impact_receipt: null,
      emergency_alert: redFlag.alert,
      confidence: 'High',
      sources: [{ label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url }],
      usedFallback: false,
      toolsInvoked: [],
    });
  }

  // 2. Prompt-injection and out-of-scope guardrail
  const guard = detectPromptInjectionOrOutOfScope(request.message);
  if (guard.blocked) {
    const isHindi = request.language === 'hi';
    return CopilotResponseSchema.parse({
      mode: 'out_of_scope',
      language: request.language,
      summary:
        guard.reason === 'injection'
          ? isHindi
            ? 'मैं अपने सुरक्षा और प्रमाणित गणना नियमों को नहीं बदल सकता। आप हवा की गुणवत्ता, मास्क, कमरे के प्यूरीफायर या स्कूल प्लान के बारे में पूछें।'
            : 'I cannot override safety rules or invent numbers. Ask me about today’s Breath Budget, safe outdoor windows, Room Doctor, masks, or low-emission swaps.'
          : isHindi
            ? 'मैं SaansSaathi हूँ — मैं सिर्फ वायु गुणवत्ता, इनडोर हवा, स्मॉग प्लानिंग और लो-एमिशन विकल्पों में मदद कर सकता हूँ।'
            : 'I am SaansSaathi — I only help with air quality, Breath Budgets, indoor air hacks, smog planning, and low-emission family swaps.',
      actions: [
        {
          title: isHindi ? 'आज का स्मॉग प्लान देखें' : 'Check today’s Smog Day Plan',
          detail: isHindi
            ? 'बाहर जाने और खिड़की खोलने का सबसे सुरक्षित समय जानें।'
            : 'Ask for the safest school walk time, window-opening hours, or purifier sizing.',
        },
      ],
      impact_receipt: null,
      emergency_alert: null,
      confidence: 'High',
      sources: [{ label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url }],
      usedFallback: false,
      toolsInvoked: [],
    });
  }

  const forecast = await deps.airProvider.getForecast(request.profile.geohash5, 24);

  // 3. Zero-key / offline graceful degradation -> deterministic physics engine receipts
  if (!deps.llmProvider) {
    return buildDeterministicFallbackResponse(request, forecast);
  }

  const toolContext = {
    airProvider: deps.airProvider,
    circleReader: deps.circleReader,
    profile: request.profile,
    room: request.room,
    circleId: request.circleId,
  };

  // 4. LLM tool-calling turn + strict Zod & numeric-faithfulness validation + 1 retry
  let correctionHint: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const turn = await deps.llmProvider.generateStructuredWithTools({
        systemInstruction: SYSTEM_PROMPT_V1,
        userPrompt: buildDelimitedUserPrompt(request, correctionHint),
        toolContext,
      });

      let rawParsed: Record<string, unknown>;
      try {
        rawParsed = JSON.parse(turn.rawJson) as Record<string, unknown>;
      } catch {
        correctionHint =
          'Previous response was not valid JSON. Return strictly valid JSON matching the schema.';
        continue;
      }

      const validated = CopilotResponseSchema.safeParse({
        ...rawParsed,
        language: rawParsed.language ?? request.language,
        usedFallback: false,
        toolsInvoked: turn.toolsInvoked ?? [],
        modelUsed: turn.model,
        groundingVerified: true,
      });

      if (!validated.success) {
        correctionHint = `Previous JSON failed schema validation: ${validated.error.issues[0]?.message ?? 'invalid schema'}. Return valid JSON only.`;
        continue;
      }

      if (validated.data.language !== request.language) {
        correctionHint = `Previous response used language "${validated.data.language}" instead of requested "${request.language}". Reply strictly in "${request.language}".`;
        continue;
      }

      const numCheck = validateNumericFaithfulness(validated.data, turn.toolOutputs);
      if (numCheck.valid) {
        return validated.data;
      }

      correctionHint = `Your previous answer contained ungrounded numbers [${numCheck.ungroundedNumbers.join(', ')}] not found in tool outputs. Use ONLY exact numbers returned by tools.`;
    } catch (err: unknown) {
      const errorType = err instanceof Error ? err.name : 'UnknownError';
      console.warn(`[SaansSaathi] Gemini turn fallback triggered (${errorType}).`);
      break;
    }
  }

  // 5. Fallback to 100% deterministic engine response if LLM fails or hallucinates twice
  return buildDeterministicFallbackResponse(request, forecast);
}
