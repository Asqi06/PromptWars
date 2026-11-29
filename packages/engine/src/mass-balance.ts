import type { RoomProfile } from '@saanssaathi/schemas';
import { VENTILATION } from './config-loader.js';

export interface MassBalanceOverrides {
  penetrationP?: number;
  baseAch?: number;
  depositionK?: number;
  sourceMultiplier?: number;
  fastMode?: boolean;
}

export interface MassBalanceResult {
  roomVolumeM3: number;
  hourlyIndoorPm25: number[];
  steadyStatePm25: number;
  peakPm25: number;
  meanPm25: number;
}

/**
 * Builds hourly indoor PM2.5 emission rate S (ug/h) from cooking fuel, exhaust hood, and incense/coil usage.
 */
export function buildIndoorSourceSchedule(room: RoomProfile, hoursCount = 24): number[] {
  const src = VENTILATION.indoorPhysicsDefaults.indoorSourcesUgPerHour;
  const cookingRate =
    room.cookingFuel === 'biomass'
      ? src.cooking_biomass
      : room.cookingFuel === 'lpg'
        ? src.cooking_lpg
        : src.cooking_induction;
  const exhaustFactor = room.hasExhaustFan
    ? 1 - VENTILATION.indoorPhysicsDefaults.exhaustHoodReductionFactor
    : 1;

  const cookingHours = new Set(room.cookingHours ?? [8, 19]);
  const incenseHours = new Set([7, 19]);

  return Array.from({ length: hoursCount }, (_, idx) => {
    const h = idx % 24;
    let total = 0;
    if (cookingHours.has(h)) {
      total += cookingRate * exhaustFactor;
    }
    if (room.usesIncenseOrCoil && incenseHours.has(h)) {
      total += src.incense_agarbatti;
    }
    return total;
  });
}

/**
 * Single-zone indoor mass-balance ODE:
 *   dC_in/dt = P * a * C_out + S/V - (a + k + CADR/V) * C_in
 * Solved with exact exponential integrator per hour so it is unconditionally stable at all CADR/ACH values.
 */
export function simulateIndoorMassBalance(
  room: RoomProfile,
  outdoorHourlyPm25: number[],
  sourceScheduleUgPerH?: number[],
  overrides?: MassBalanceOverrides,
): MassBalanceResult {
  const defaults = VENTILATION.indoorPhysicsDefaults;
  const safeArea = Math.max(1, Number.isFinite(room.areaM2) ? room.areaM2 : 15);
  const safeHeight = Math.max(2, Number.isFinite(room.ceilingHeightM) ? room.ceilingHeightM : 3);
  const volumeM3 = safeArea * safeHeight;
  const safeCadr = Math.max(0, Number.isFinite(room.cadrM3h) ? room.cadrM3h : 0);

  const rawP = overrides?.penetrationP;
  const P = Math.max(
    0.1,
    Math.min(
      1,
      rawP !== undefined && Number.isFinite(rawP)
        ? rawP
        : defaults.penetrationFactorP[room.leakiness],
    ),
  );
  const rawAch = overrides?.baseAch;
  const baseAch = Math.max(
    0,
    rawAch !== undefined && Number.isFinite(rawAch)
      ? rawAch
      : defaults.leakinessAch[room.leakiness],
  );
  const rawK = overrides?.depositionK;
  const k = Math.max(
    0,
    rawK !== undefined && Number.isFinite(rawK) ? rawK : defaults.depositionRateKPerHour,
  );
  const rawMult = overrides?.sourceMultiplier;
  const srcMult = Math.max(0, rawMult !== undefined && Number.isFinite(rawMult) ? rawMult : 1);

  const hours = outdoorHourlyPm25.length > 0 ? outdoorHourlyPm25 : [150];
  const sources =
    sourceScheduleUgPerH && sourceScheduleUgPerH.length === hours.length
      ? sourceScheduleUgPerH
      : buildIndoorSourceSchedule(room, hours.length);
  const openWindowMask = new Uint8Array(24);
  for (const h of room.windowsOpenHours ?? []) {
    if (h >= 0 && h < 24) openWindowMask[h] = 1;
  }

  const cadrAch = safeCadr / volumeM3;
  const firstOutdoor = Math.max(0, Number.isFinite(hours[0]) ? hours[0]! : 0);
  const initialLambda = baseAch + k + cadrAch;
  let currentC =
    initialLambda > 1e-6 ? (P * baseAch * firstOutdoor) / initialLambda : firstOutdoor * P;

  const fastMode = overrides?.fastMode === true;
  const hourlyIndoorPm25 = new Array<number>(hours.length);
  const invVol = 1 / volumeM3;

  for (let i = 0; i < hours.length; i++) {
    const rawOut = hours[i] ?? 0;
    const cOut = Number.isFinite(rawOut) && rawOut > 0 ? rawOut : 0;
    const rawSrc = sources[i] ?? 0;
    const sRate = (Number.isFinite(rawSrc) && rawSrc > 0 ? rawSrc : 0) * srcMult;
    const isWindowOpen = openWindowMask[i % 24] === 1;
    const a = baseAch + (isWindowOpen ? defaults.windowOpenExtraAch : 0);
    const pEff = isWindowOpen ? (P + 0.12 < 1 ? P + 0.12 : 1) : P;
    const lambda = a + k + cadrAch;
    const inflow = pEff * a * cOut + sRate * invVol;

    if (lambda <= 1e-9) {
      currentC = currentC + inflow;
    } else {
      const cEq = inflow / lambda;
      currentC = cEq + (currentC - cEq) * Math.exp(-lambda);
    }
    if (currentC < 0) currentC = 0;
    hourlyIndoorPm25[i] = fastMode ? currentC : Math.round(currentC * 100) / 100;
  }

  if (fastMode) {
    return {
      roomVolumeM3: volumeM3,
      hourlyIndoorPm25,
      steadyStatePm25: 0,
      peakPm25: 0,
      meanPm25: 0,
    };
  }

  const meanOutdoor =
    hours.reduce((acc, v) => acc + Math.max(0, Number.isFinite(v) ? v : 0), 0) / hours.length;
  const meanSource =
    sources.reduce((acc, v) => acc + Math.max(0, Number.isFinite(v) ? v : 0) * srcMult, 0) /
    sources.length;
  const steadyLambda = baseAch + k + cadrAch;
  const steadyStatePm25 =
    steadyLambda > 1e-9
      ? Number(((P * baseAch * meanOutdoor + meanSource / volumeM3) / steadyLambda).toFixed(2))
      : Number((meanOutdoor * P).toFixed(2));

  const peakPm25 = Number(Math.max(...hourlyIndoorPm25, 0).toFixed(2));
  const meanPm25 = Number(
    (hourlyIndoorPm25.reduce((a, b) => a + b, 0) / hourlyIndoorPm25.length).toFixed(2),
  );

  return {
    roomVolumeM3: Number(volumeM3.toFixed(2)),
    hourlyIndoorPm25,
    steadyStatePm25,
    peakPm25,
    meanPm25,
  };
}
