import { z } from 'zod';
import { Geohash5Schema } from './geohash.js';

export const LanguageSchema = z.enum(['en', 'hi', 'gu', 'bn', 'pa', 'ur']);
export type Language = z.infer<typeof LanguageSchema>;

export const AgeGroupSchema = z.enum(['toddler', 'child', 'teen', 'adult', 'elder']);
export type AgeGroup = z.infer<typeof AgeGroupSchema>;

export const ActivityLevelSchema = z.enum(['sleep', 'rest', 'light', 'moderate', 'vigorous']);
export type ActivityLevel = z.infer<typeof ActivityLevelSchema>;

export const MaskTypeSchema = z.enum(['none', 'cloth', 'surgical', 'n95_loose', 'n95_fitted']);
export type MaskType = z.infer<typeof MaskTypeSchema>;

export const SensitivityFlagsSchema = z
  .object({
    asthma: z.boolean().default(false),
    copd: z.boolean().default(false),
    pregnant: z.boolean().default(false),
  })
  .strict();
export type SensitivityFlags = z.infer<typeof SensitivityFlagsSchema>;

export const FamilyMemberSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(60),
    ageGroup: AgeGroupSchema,
    sensitivity: SensitivityFlagsSchema,
    defaultMask: MaskTypeSchema.default('none'),
  })
  .strict();
export type FamilyMember = z.infer<typeof FamilyMemberSchema>;

export const RoutineSlotSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(80),
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(1).max(24),
    environment: z.enum(['indoor', 'outdoor', 'commute']),
    activity: ActivityLevelSchema,
    mask: MaskTypeSchema.default('none'),
    flexible: z.boolean().default(true),
  })
  .strict()
  .refine((slot) => slot.endHour > slot.startHour, {
    message: 'endHour must be greater than startHour',
  });
export type RoutineSlot = z.infer<typeof RoutineSlotSchema>;

export const FamilyProfileSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(80),
    geohash5: Geohash5Schema,
    cityLabel: z.string().min(1).max(80),
    language: LanguageSchema.default('en'),
    members: z.array(FamilyMemberSchema).min(1).max(12),
    routine: z.array(RoutineSlotSchema).max(24).default([]),
    commuteMode: z.enum(['walk', 'car', 'two_wheeler', 'metro', 'bus']).default('walk'),
    cookingFuel: z.enum(['induction', 'lpg', 'biomass']).default('lpg'),
    heatingSource: z.enum(['none', 'electric', 'coal_wood']).default('none'),
  })
  .strict();
export type FamilyProfile = z.infer<typeof FamilyProfileSchema>;
