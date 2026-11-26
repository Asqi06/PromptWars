import { z } from 'zod';

export const UncertaintyRangeSchema = z
  .object({
    p10: z.number().finite(),
    p50: z.number().finite(),
    p90: z.number().finite(),
  })
  .refine((r) => r.p10 <= r.p50 && r.p50 <= r.p90, {
    message: 'Uncertainty range must satisfy p10 <= p50 <= p90',
  });
export type UncertaintyRange = z.infer<typeof UncertaintyRangeSchema>;

export const SourceCitationSchema = z.object({
  label: z.string().min(1),
  url: z.string().url(),
});
export type SourceCitation = z.infer<typeof SourceCitationSchema>;

export const ImpactReceiptSchema = z.object({
  id: z.string().min(1),
  whatChanged: z.string().min(1),
  impactHeadline: z.string().min(1),
  deltaPercent: UncertaintyRangeSchema,
  deltaDoseUg: UncertaintyRangeSchema,
  assumptions: z.array(z.string().min(1)).min(1),
  confidence: z.enum(['High', 'Medium', 'Low']),
  sources: z.array(SourceCitationSchema).min(1),
  disclaimer: z.string().min(1),
});
export type ImpactReceipt = z.infer<typeof ImpactReceiptSchema>;

export const RoomProfileSchema = z
  .object({
    name: z.string().min(1).max(60).default('Living / Bedroom'),
    areaM2: z.number().positive().max(500),
    ceilingHeightM: z.number().min(2).max(6).default(3),
    leakiness: z.enum(['tight', 'average', 'leaky']).default('average'),
    purifierId: z.string().min(1).default('none'),
    cadrM3h: z.number().min(0).max(2000).default(0),
    cookingFuel: z.enum(['induction', 'lpg', 'biomass']).default('lpg'),
    hasExhaustFan: z.boolean().default(false),
    usesIncenseOrCoil: z.boolean().default(false),
    windowsOpenHours: z.array(z.number().int().min(0).max(23)).default([]),
    cookingHours: z.array(z.number().int().min(0).max(23)).default([8, 19]),
  })
  .strict();
export type RoomProfile = z.infer<typeof RoomProfileSchema>;

export const RoomSimulationSchema = z.object({
  roomVolumeM3: z.number().positive(),
  hourlyIndoorPm25: z.array(z.number().min(0)),
  hourlyOutdoorPm25: z.array(z.number().min(0)),
  steadyStatePm25: z.number().min(0),
  peakPm25: z.number().min(0),
  meanPm25: z.number().min(0),
  recommendedCadrM3h: z.number().positive(),
  isPurifierAdequate: z.boolean(),
  cleanAirChangesPerHour: z.number().min(0),
});
export type RoomSimulation = z.infer<typeof RoomSimulationSchema>;

export const SwapOptionSchema = z.object({
  id: z.string().min(1),
  category: z.enum(['transport', 'cooking', 'heating', 'waste']),
  title: z.string().min(1),
  titleHi: z.string().min(1),
  personalLedger: z.object({
    doseDeltaUg: UncertaintyRangeSchema,
    doseDeltaPercent: UncertaintyRangeSchema,
    meaningfulPersonalBenefit: z.boolean(),
  }),
  cityLedger: z.object({
    pm25GramsAvoidedPerDay: z.number().min(0),
    noxGramsAvoidedPerDay: z.number().min(0),
    co2eGramsAvoidedPerDay: z.number().min(0),
  }),
  honestyNote: z.string().min(1),
  honestyNoteHi: z.string().min(1),
  receipt: ImpactReceiptSchema,
});
export type SwapOption = z.infer<typeof SwapOptionSchema>;
