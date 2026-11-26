import { z } from 'zod';
import { Geohash5Schema } from './geohash.js';

export const MohallaCircleSchema = z.object({
  circleId: z.string().min(1).max(64),
  name: z.string().min(2).max(80),
  type: z.enum(['society', 'school', 'mohalla']),
  geohash5: Geohash5Schema,
  inviteCode: z.string().min(4).max(16),
  createdAt: z.string().min(1),
});
export type MohallaCircle = z.infer<typeof MohallaCircleSchema>;

export const CircleContributionSchema = z.object({
  anonymousMemberId: z.string().min(4).max(64),
  pm25GramsAvoided: z.number().min(0).max(50000),
  noxGramsAvoided: z.number().min(0).max(50000),
  co2eGramsAvoided: z.number().min(0).max(5000000),
  childrenDoseSavedPercent: z.number().min(0).max(100),
  updatedAt: z.string().min(1),
});
export type CircleContribution = z.infer<typeof CircleContributionSchema>;

export const CircleAggregatesSchema = z.object({
  totalPm25GramsAvoided: z.number().min(0),
  totalNoxGramsAvoided: z.number().min(0),
  totalCo2eGramsAvoided: z.number().min(0),
  childrenDoseSavedPercentAvg: z.number().min(0).max(100),
});
export type CircleAggregates = z.infer<typeof CircleAggregatesSchema>;

export const CircleStatsSchema = z
  .object({
    circleId: z.string().min(1),
    name: z.string().min(1),
    type: z.enum(['society', 'school', 'mohalla']),
    geohash5: Geohash5Schema,
    inviteCode: z.string().optional(),
    memberCount: z.number().int().min(0),
    minRequired: z.literal(5).default(5),
    suppressed: z.boolean(),
    aggregates: CircleAggregatesSchema.nullable(),
  })
  .refine(
    (stats) =>
      stats.memberCount < stats.minRequired
        ? stats.suppressed === true && stats.aggregates === null
        : stats.suppressed === false && stats.aggregates !== null,
    {
      message: 'k-anonymity violation: circles with < 5 members must suppress aggregates',
    },
  );
export type CircleStats = z.infer<typeof CircleStatsSchema>;
