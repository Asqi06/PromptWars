import { z } from 'zod';
import { ImpactReceiptSchema, RoomProfileSchema } from './engine.js';
import { FamilyProfileSchema, LanguageSchema } from './profile.js';

export const EmergencyAlertSchema = z.object({
  severity: z.enum(['red_flag', 'severe_smog']),
  headline: z.string().min(1),
  immediateSteps: z.array(z.string().min(1)).min(1),
  emergencyContacts: z.array(z.string().min(1)).min(1),
  disclaimer: z.string().min(1),
});
export type EmergencyAlert = z.infer<typeof EmergencyAlertSchema>;

export const CopilotActionSchema = z.object({
  title: z.string().min(1),
  detail: z.string().min(1),
  timeWindow: z.string().optional(),
});
export type CopilotAction = z.infer<typeof CopilotActionSchema>;

export const CopilotHistoryTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().min(1).max(800),
});
export type CopilotHistoryTurn = z.infer<typeof CopilotHistoryTurnSchema>;

export const CopilotRequestSchema = z.object({
  message: z.string().min(1).max(1200),
  language: LanguageSchema.default('en'),
  profile: FamilyProfileSchema,
  room: RoomProfileSchema,
  circleId: z.string().min(1).max(64).optional(),
  history: z.array(CopilotHistoryTurnSchema).max(8).optional(),
});
export type CopilotRequest = z.infer<typeof CopilotRequestSchema>;

export const CopilotResponseSchema = z.object({
  mode: z.enum(['normal', 'emergency_red_flag', 'out_of_scope', 'fallback_deterministic']),
  language: LanguageSchema,
  summary: z.string().min(1),
  actions: z.array(CopilotActionSchema),
  impact_receipt: ImpactReceiptSchema.nullable(),
  emergency_alert: EmergencyAlertSchema.nullable().default(null),
  confidence: z.enum(['High', 'Medium', 'Low']),
  sources: z.array(z.object({ label: z.string().min(1), url: z.string().url() })),
  usedFallback: z.boolean().default(false),
  toolsInvoked: z.array(z.string()).default([]),
  modelUsed: z.string().optional(),
  groundingVerified: z.boolean().default(true),
});
export type CopilotResponse = z.infer<typeof CopilotResponseSchema>;

export const SchoolDecisionSchema = z.object({
  status: z.enum(['GO', 'MODIFY', 'NO_GO']),
  headline: z.string().min(1),
  peakSchoolHoursPm25: z.number().min(0),
  meanSchoolHoursPm25: z.number().min(0),
  guidance: z.array(z.string().min(1)).min(1),
  parentNoticeEn: z.string().min(1),
  parentNoticeHi: z.string().min(1),
  receipt: ImpactReceiptSchema,
});
export type SchoolDecision = z.infer<typeof SchoolDecisionSchema>;
