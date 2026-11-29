import type { CircleStats, FamilyProfile, RoomProfile } from '@saanssaathi/schemas';
import {
  buildSmogDayPlan,
  computeExposureWithUncertainty,
  diagnoseRoom,
  evaluateSwaps,
} from '@saanssaathi/engine';
import type { AirProvider } from '@saanssaathi/providers';

export const READ_ONLY_TOOL_NAMES = [
  'get_air_now',
  'get_forecast',
  'compute_exposure',
  'simulate_room',
  'find_swaps',
  'get_circle_stats',
] as const;

export type ReadOnlyToolName = (typeof READ_ONLY_TOOL_NAMES)[number];

export interface CircleReader {
  getCircleStats(circleId: string): Promise<CircleStats | null>;
}

export interface ToolRuntimeContext {
  airProvider: AirProvider;
  circleReader?: CircleReader;
  profile: FamilyProfile;
  room: RoomProfile;
  circleId?: string;
}

export const GEMINI_TOOL_DECLARATIONS = [
  {
    type: 'function' as const,
    name: 'get_air_now',
    description:
      'Returns current PM2.5, wind speed, and boundary layer height for the coarse geohash-5.',
    parameters: {
      type: 'object',
      properties: {
        geohash: { type: 'string', description: '5-character coarse geohash' },
      },
      required: ['geohash'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_forecast',
    description: 'Returns hourly PM2.5, wind, and boundary layer forecast for 24-48 hours.',
    parameters: {
      type: 'object',
      properties: {
        geohash: { type: 'string' },
        hours: { type: 'number', description: 'Number of forecast hours (24 or 48)' },
      },
      required: ['geohash'],
    },
  },
  {
    type: 'function' as const,
    name: 'compute_exposure',
    description:
      'Runs deterministic Monte-Carlo inhaled dose & Smog Day Planner with Impact Receipts.',
    parameters: {
      type: 'object',
      properties: {
        geohash: { type: 'string' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'simulate_room',
    description:
      'Runs single-zone indoor mass-balance Room Doctor simulation (CADR, DIY CR-box, hacks).',
    parameters: {
      type: 'object',
      properties: {
        geohash: { type: 'string' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'find_swaps',
    description:
      'Returns ranked sustainable swaps with Two Ledgers (Mera Dose vs Shehar ka Kharcha).',
    parameters: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description: 'Optional filter: transport|cooking|heating|waste',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_circle_stats',
    description: 'Returns k-anonymous (k>=5) Mohalla Circle aggregate impact statistics.',
    parameters: {
      type: 'object',
      properties: {
        circleId: { type: 'string' },
      },
    },
  },
];

export async function executeReadOnlyTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolRuntimeContext,
): Promise<unknown> {
  const geohash =
    typeof args.geohash === 'string' && /^[0-9bcdefghjkmnpqrstuvwxyz]{5}$/.test(args.geohash)
      ? args.geohash
      : ctx.profile.geohash5;

  switch (name as ReadOnlyToolName) {
    case 'get_air_now':
      return ctx.airProvider.getAirNow(geohash);
    case 'get_forecast': {
      const hours = typeof args.hours === 'number' ? Math.max(12, Math.min(48, args.hours)) : 24;
      const fc = await ctx.airProvider.getForecast(geohash, hours);
      return {
        geohash5: fc.geohash5,
        sourceQuality: fc.sourceQuality,
        provider: fc.provider,
        peakPm25: Math.max(...fc.hourly.map((h) => h.pm25)),
        minPm25: Math.min(...fc.hourly.map((h) => h.pm25)),
        sampleHours: fc.hourly.slice(0, 24).map((h) => ({
          hour: h.hourOfDay,
          pm25: h.pm25,
          blhM: h.boundaryLayerHeightM,
        })),
      };
    }
    case 'compute_exposure': {
      const fc = await ctx.airProvider.getForecast(geohash, 24);
      const exposure = computeExposureWithUncertainty(ctx.profile, fc, ctx.room, {
        samples: 150,
        seed: 2026,
      });
      const plan = buildSmogDayPlan(ctx.profile, fc, ctx.room);
      return {
        exposure,
        bestVentilationWindow: plan.bestVentilationWindow,
        safestOutdoorHour: plan.safestOutdoorHour,
        recommendations: plan.recommendations,
        emergencyTriggered: plan.emergencyTriggered,
      };
    }
    case 'simulate_room': {
      const fc = await ctx.airProvider.getForecast(geohash, 24);
      const diag = diagnoseRoom(ctx.room, fc);
      return {
        meanIndoorPm25: diag.simulation.meanPm25,
        peakIndoorPm25: diag.simulation.peakPm25,
        recommendedCadrM3h: diag.simulation.recommendedCadrM3h,
        isPurifierAdequate: diag.simulation.isPurifierAdequate,
        diyCorsiRosenthal: diag.diyCorsiRosenthal,
        plantMythBuster: diag.plantMythBuster,
        receipt: diag.receipt,
      };
    }
    case 'find_swaps': {
      const fc = await ctx.airProvider.getForecast(geohash, 24);
      const all = evaluateSwaps(ctx.profile, fc, ctx.room);
      const cat = typeof args.category === 'string' ? args.category : undefined;
      return cat ? all.filter((s) => s.category === cat) : all.slice(0, 4);
    }
    case 'get_circle_stats': {
      const cid = typeof args.circleId === 'string' ? args.circleId : ctx.circleId;
      if (!cid || !ctx.circleReader) {
        return { message: 'No Mohalla Circle joined yet.' };
      }
      return (await ctx.circleReader.getCircleStats(cid)) ?? { message: 'Circle not found.' };
    }
    default:
      throw new Error(`Disallowed or unknown tool requested: ${name}`);
  }
}
