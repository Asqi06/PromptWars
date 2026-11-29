import type { AirForecast, ImpactReceipt, RoomProfile, RoomSimulation } from '@saanssaathi/schemas';
import { BENCHMARKS, PURIFIERS, VENTILATION } from './config-loader.js';
import { buildIndoorSourceSchedule, simulateIndoorMassBalance } from './mass-balance.js';

export interface RoomDiagnosis {
  simulation: RoomSimulation;
  withRecommendedPurifierCurve: number[];
  diyCorsiRosenthal: {
    cadrM3hDefault: number;
    cadrM3hRange: number[];
    costInrRange: number[];
    estimatedIndoorMeanPm25: number;
    materials: string[];
    source: string;
  };
  cookingHacks: string[];
  maskGuide: Array<{ audience: string; recommendation: string; fitTip: string }>;
  plantMythBuster: {
    cadrPerPlantM3h: number;
    plantsNeededForEquivalentCadr: number;
    explanation: string;
    source: string;
    url: string;
  };
  receipt: ImpactReceipt;
}

export function diagnoseRoom(room: RoomProfile, forecast: AirForecast): RoomDiagnosis {
  const rawOutdoor = forecast.hourly.slice(0, 24).map((h) => h.pm25);
  const outdoor24 = rawOutdoor.length > 0 ? rawOutdoor : [150];
  const safeCadr = Math.max(0, Number.isFinite(room.cadrM3h) ? room.cadrM3h : 0);
  const sources = buildIndoorSourceSchedule(room, outdoor24.length);
  const baseSim = simulateIndoorMassBalance(room, outdoor24, sources);

  const recommendedCadrM3h = Math.ceil(
    baseSim.roomVolumeM3 * PURIFIERS.targetCleanAirChangesPerHour,
  );
  const cleanAirChangesPerHour = Number((safeCadr / baseSim.roomVolumeM3).toFixed(2));
  const isPurifierAdequate = safeCadr >= recommendedCadrM3h * 0.85;

  const simulation: RoomSimulation = {
    roomVolumeM3: baseSim.roomVolumeM3,
    hourlyIndoorPm25: baseSim.hourlyIndoorPm25,
    hourlyOutdoorPm25: outdoor24.map((v) => Number(v.toFixed(1))),
    steadyStatePm25: baseSim.steadyStatePm25,
    peakPm25: baseSim.peakPm25,
    meanPm25: baseSim.meanPm25,
    recommendedCadrM3h,
    isPurifierAdequate,
    cleanAirChangesPerHour,
  };

  const upgradedSim = simulateIndoorMassBalance(
    {
      ...room,
      cadrM3h: Math.max(room.cadrM3h, recommendedCadrM3h),
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
    },
    outdoor24,
  );

  const crBoxSim = simulateIndoorMassBalance(
    { ...room, cadrM3h: PURIFIERS.diyCorsiRosenthal.cadrM3hDefault },
    outdoor24,
    sources,
  );

  const cookingHacks: string[] = [];
  if (room.cookingFuel === 'biomass') {
    cookingHacks.push(
      'Biomass/chulha creates >10,000 µg/h spikes — cook near an open exterior exhaust or transition to LPG/induction.',
    );
  }
  if (!room.hasExhaustFan) {
    cookingHacks.push(
      'Run a kitchen exhaust fan or chimney during cooking and for 20 minutes afterwards (~55% lower indoor PM2.5 spikes).',
    );
  }
  if (room.usesIncenseOrCoil) {
    cookingHacks.push(
      'Agarbatti & mosquito coils release ~2,200–3,200 µg/h PM2.5 — switch to liquid vaporizers/nets and unlit natural fragrances on smog days.',
    );
  }
  cookingHacks.push(
    'Cover pans while boiling/simmering and wipe surfaces with a damp cloth instead of dry sweeping to prevent dust resuspension.',
  );

  const maskGuide = [
    {
      audience: 'Adults & Teens',
      recommendation:
        'NIOSH N95 / FFP2 / BIS-certified KN95 (non-valved preferred for community protection)',
      fitTip:
        'Pinch the nose bridge wire firmly and check that air does not leak around glasses or cheeks.',
    },
    {
      audience: 'Children (ages 3–12)',
      recommendation:
        'Child-sized KF94 or small N95/FFP2 respirator — avoid adult masks that gap at the chin.',
      fitTip:
        'Do not mask children under 2 years old; reduce outdoor time and use filtered indoor air instead.',
    },
    {
      audience: 'Elders with COPD / Asthma',
      recommendation:
        'Low-breathing-resistance FFP2/KF94 for short essential trips; prioritise staying in purified rooms.',
      fitTip:
        'If a mask causes breathlessness or dizziness, move indoors immediately and consult your doctor.',
    },
  ];

  const plantsNeededForEquivalentCadr = Math.ceil(
    recommendedCadrM3h / PURIFIERS.plantMythBuster.cadrPerPlantM3h,
  );

  const reductionPct =
    baseSim.meanPm25 > 0
      ? Math.max(0, ((baseSim.meanPm25 - upgradedSim.meanPm25) / baseSim.meanPm25) * 100)
      : 0;
  const p50 = Number(reductionPct.toFixed(1));
  const p10 = Number(Math.max(0, p50 * 0.78).toFixed(1));
  const p90 = Number(Math.min(96, p50 * 1.15).toFixed(1));

  const ugDiff = Math.max(0, baseSim.meanPm25 - upgradedSim.meanPm25);
  const receipt: ImpactReceipt = {
    id: 'receipt-room-doctor',
    whatChanged: `Size filtration to ${recommendedCadrM3h} m³/h CADR (or DIY Corsi-Rosenthal Box), run kitchen exhaust, and pause indoor smoke`,
    impactHeadline: `Indoor 24h mean PM2.5 drops from ${baseSim.meanPm25} to ${upgradedSim.meanPm25} µg/m³ (~${Math.round(p50)}%, range ${Math.round(p10)}–${Math.round(p90)}%)`,
    deltaPercent: { p10, p50, p90 },
    deltaDoseUg: {
      p10: Number((ugDiff * 0.8).toFixed(1)),
      p50: Number(ugDiff.toFixed(1)),
      p90: Number((ugDiff * 1.2).toFixed(1)),
    },
    assumptions: [
      `Room volume = ${baseSim.roomVolumeM3} m³ (${room.areaM2} m² × ${room.ceilingHeightM} m)`,
      `Leakiness "${room.leakiness}": ACH = ${VENTILATION.indoorPhysicsDefaults.leakinessAch[room.leakiness]} h⁻¹, penetration P = ${VENTILATION.indoorPhysicsDefaults.penetrationFactorP[room.leakiness]}`,
      `Deposition rate k = ${VENTILATION.indoorPhysicsDefaults.depositionRateKPerHour} h⁻¹ (Nazaroff 2004)`,
    ],
    confidence: 'Medium',
    sources: [
      { label: 'US EPA Home Air Cleaners Guide', url: PURIFIERS.url },
      { label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url },
      { label: 'Cummings & Waring (2020) Indoor Plants Study', url: PURIFIERS.plantMythBuster.url },
    ],
    disclaimer: BENCHMARKS.medicalDisclaimer,
  };

  return {
    simulation,
    withRecommendedPurifierCurve: upgradedSim.hourlyIndoorPm25,
    diyCorsiRosenthal: {
      cadrM3hDefault: PURIFIERS.diyCorsiRosenthal.cadrM3hDefault,
      cadrM3hRange: [...PURIFIERS.diyCorsiRosenthal.cadrM3hRange],
      costInrRange: [...PURIFIERS.diyCorsiRosenthal.costInrRange],
      estimatedIndoorMeanPm25: crBoxSim.meanPm25,
      materials: [...PURIFIERS.diyCorsiRosenthal.materials],
      source: PURIFIERS.diyCorsiRosenthal.source,
    },
    cookingHacks,
    maskGuide,
    plantMythBuster: {
      cadrPerPlantM3h: PURIFIERS.plantMythBuster.cadrPerPlantM3h,
      plantsNeededForEquivalentCadr,
      explanation: `Houseplants clean air at only ~${PURIFIERS.plantMythBuster.cadrPerPlantM3h} m³/h per plant. To match your room's required ${recommendedCadrM3h} m³/h CADR, you would need ~${plantsNeededForEquivalentCadr.toLocaleString('en-IN')} potted plants packed into one room!`,
      source: PURIFIERS.plantMythBuster.source,
      url: PURIFIERS.plantMythBuster.url,
    },
    receipt,
  };
}
