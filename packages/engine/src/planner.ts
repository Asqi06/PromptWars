import type {
  AirForecast,
  FamilyProfile,
  ImpactReceipt,
  RoomProfile,
  UncertaintyRange,
} from '@saanssaathi/schemas';
import { BENCHMARKS, VENTILATION } from './config-loader.js';
import { simulateIndoorMassBalance } from './mass-balance.js';
import { computeExposureWithUncertainty } from './monte-carlo.js';

export interface PlannerHour {
  hourOfDay: number;
  timestamp: string;
  outdoorPm25: number;
  indoorPm25: number;
  windSpeedKmh: number;
  boundaryLayerHeightM: number;
  ventilationScore: number;
  recommendation: 'open_windows' | 'ok_outdoor' | 'mask_outdoor' | 'stay_indoors';
}

export interface SmogDayPlan {
  hourlySlots: PlannerHour[];
  bestVentilationWindow: { startHour: number; endHour: number; avgOutdoorPm25: number };
  safestOutdoorHour: { hourOfDay: number; pm25: number };
  recommendations: Array<{ action: string; actionHi: string; receipt: ImpactReceipt }>;
  emergencyTriggered: boolean;
  peakOutdoorPm25: number;
}

function makeDeltaRange(
  base: UncertaintyRange,
  improved: UncertaintyRange,
): {
  deltaUg: UncertaintyRange;
  deltaPercent: UncertaintyRange;
} {
  const safeBase = Math.max(1, base.p50);
  const d10 = Number(Math.max(0, base.p10 - improved.p90).toFixed(1));
  const d50 = Number(Math.max(0, base.p50 - improved.p50).toFixed(1));
  const d90 = Number(Math.max(d50, base.p90 - improved.p10).toFixed(1));
  const orderedUg: UncertaintyRange = {
    p10: Math.min(d10, d50),
    p50: d50,
    p90: Math.max(d50, d90),
  };

  const pct10 = Number(Math.max(0, Math.min(95, (orderedUg.p10 / safeBase) * 100)).toFixed(1));
  const pct50 = Number(Math.max(pct10, Math.min(95, (orderedUg.p50 / safeBase) * 100)).toFixed(1));
  const pct90 = Number(Math.max(pct50, Math.min(98, (orderedUg.p90 / safeBase) * 100)).toFixed(1));

  return {
    deltaUg: orderedUg,
    deltaPercent: { p10: pct10, p50: pct50, p90: pct90 },
  };
}

export function buildSmogDayPlan(
  profile: FamilyProfile,
  forecast: AirForecast,
  room: RoomProfile,
): SmogDayPlan {
  const day24 =
    forecast.hourly.length > 0
      ? forecast.hourly.slice(0, 24)
      : [
          {
            timestamp: forecast.generatedAt,
            hourOfDay: 12,
            pm25: 150,
            windSpeedKmh: 5,
            boundaryLayerHeightM: 450,
          },
        ];
  const outdoor24 = day24.map((h) => h.pm25);
  const indoorSim = simulateIndoorMassBalance(room, outdoor24);

  const hourlySlots: PlannerHour[] = day24.map((pt, idx) => {
    const indoorPm = indoorSim.hourlyIndoorPm25[idx] ?? indoorSim.meanPm25;
    // Lower PM2.5 + higher boundary layer + higher wind => better ventilation score
    const dispersionBonus = Math.min(40, pt.boundaryLayerHeightM / 30 + pt.windSpeedKmh * 1.2);
    const ventilationScore = Number(Math.max(0, 100 - pt.pm25 / 3 + dispersionBonus).toFixed(1));

    let recommendation: PlannerHour['recommendation'] = 'ok_outdoor';
    if (pt.pm25 >= BENCHMARKS.emergencyPm25ThresholdUgM3) {
      recommendation = 'stay_indoors';
    } else if (pt.pm25 >= 120) {
      recommendation = 'mask_outdoor';
    } else if (pt.pm25 < indoorPm && pt.boundaryLayerHeightM >= 500) {
      recommendation = 'open_windows';
    }

    return {
      hourOfDay: pt.hourOfDay,
      timestamp: pt.timestamp,
      outdoorPm25: Number(pt.pm25.toFixed(1)),
      indoorPm25: Number(indoorPm.toFixed(1)),
      windSpeedKmh: Number(pt.windSpeedKmh.toFixed(1)),
      boundaryLayerHeightM: Math.round(pt.boundaryLayerHeightM),
      ventilationScore,
      recommendation,
    };
  });

  // Find best 2-hour window for opening windows (lowest combined outdoor PM2.5 + highest dispersion)
  let bestStartIdx = 12;
  let bestWindowScore = -Infinity;
  for (let i = 0; i < Math.max(1, hourlySlots.length - 1); i++) {
    const a = hourlySlots[i]!;
    const b = hourlySlots[Math.min(hourlySlots.length - 1, i + 1)]!;
    const score = (a.ventilationScore + b.ventilationScore) / 2;
    if (score > bestWindowScore) {
      bestWindowScore = score;
      bestStartIdx = i;
    }
  }
  const bestStartSlot = hourlySlots[bestStartIdx]!;
  const bestEndSlot = hourlySlots[Math.min(hourlySlots.length - 1, bestStartIdx + 1)]!;
  const bestVentilationWindow = {
    startHour: bestStartSlot.hourOfDay,
    endHour: (bestEndSlot.hourOfDay + 1) % 24 || 24,
    avgOutdoorPm25: Number(((bestStartSlot.outdoorPm25 + bestEndSlot.outdoorPm25) / 2).toFixed(1)),
  };

  const safestSlot = hourlySlots.reduce(
    (best, cur) => (cur.outdoorPm25 < best.outdoorPm25 ? cur : best),
    hourlySlots[0]!,
  );

  const primaryMember = profile.members[0]!;
  const baseExp = computeExposureWithUncertainty(profile, forecast, room, {
    samples: 120,
    seed: 11,
  });
  const baseMember = baseExp.members[0]!;

  const recommendations: SmogDayPlan['recommendations'] = [];

  // Recommendation 1: Shift flexible outdoor routine or wear fitted N95
  const outdoorSlot = profile.routine.find((s) => s.environment !== 'indoor');
  if (outdoorSlot) {
    const targetHour = bestStartSlot.hourOfDay;
    const shiftedProfile: FamilyProfile = {
      ...profile,
      routine: profile.routine.map((s) =>
        s.id === outdoorSlot.id
          ? {
              ...s,
              startHour: outdoorSlot.flexible ? targetHour : s.startHour,
              endHour: outdoorSlot.flexible ? Math.min(24, targetHour + 1) : s.endHour,
              mask: 'n95_fitted',
            }
          : s,
      ),
    };
    const improvedExp = computeExposureWithUncertainty(shiftedProfile, forecast, room, {
      samples: 120,
      seed: 11,
    });
    const deltas = makeDeltaRange(baseMember.doseUg, improvedExp.members[0]!.doseUg);
    const whatChanged = outdoorSlot.flexible
      ? `Shift "${outdoorSlot.label}" from ${outdoorSlot.startHour}:00 to ${targetHour}:00 with fitted N95`
      : `Use well-fitted N95 during "${outdoorSlot.label}" (${outdoorSlot.startHour}:00)`;
    recommendations.push({
      action: whatChanged,
      actionHi: outdoorSlot.flexible
        ? `"${outdoorSlot.label}" को ${outdoorSlot.startHour}:00 के बजाय ${targetHour}:00 बजे फ़िटेड N95 के साथ करें`
        : `"${outdoorSlot.label}" (${outdoorSlot.startHour}:00) के दौरान फ़िटेड N95 मास्क पहनें`,
      receipt: {
        id: 'rec-commute-shift',
        whatChanged,
        impactHeadline: `${primaryMember.name}'s daily PM2.5 dose drops ~${Math.round(deltas.deltaPercent.p50)}% (range ${Math.round(deltas.deltaPercent.p10)}–${Math.round(deltas.deltaPercent.p90)}%)`,
        deltaPercent: deltas.deltaPercent,
        deltaDoseUg: deltas.deltaUg,
        assumptions: [
          `Ventilation rate for ${primaryMember.ageGroup} (${outdoorSlot.activity}): ${VENTILATION.ventilationRatesM3PerHour[primaryMember.ageGroup][outdoorSlot.activity]} m³/h (EPA EFH)`,
          'Fitted N95 filtration efficiency η = 88–97% (NIOSH/Shakya et al.)',
          `Outdoor PM2.5 falls from ${hourlySlots[outdoorSlot.startHour]?.outdoorPm25 ?? bestStartSlot.outdoorPm25} to ${bestStartSlot.outdoorPm25} µg/m³`,
        ],
        confidence: forecast.sourceQuality === 'live' ? 'High' : 'Medium',
        sources: [
          { label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url },
          { label: 'US EPA Exposure Factors Handbook', url: VENTILATION.url },
        ],
        disclaimer: BENCHMARKS.medicalDisclaimer,
      },
    });
  }

  // Recommendation 2: Optimize window ventilation + indoor filtration
  const optimizedRoom: RoomProfile = {
    ...room,
    windowsOpenHours: [bestVentilationWindow.startHour],
    cadrM3h: Math.max(room.cadrM3h, 300),
    hasExhaustFan: true,
    usesIncenseOrCoil: false,
  };
  const improvedIndoorExp = computeExposureWithUncertainty(profile, forecast, optimizedRoom, {
    samples: 120,
    seed: 11,
  });
  const indoorDeltas = makeDeltaRange(baseMember.doseUg, improvedIndoorExp.members[0]!.doseUg);
  const windowAction = `Open windows only ${bestVentilationWindow.startHour}:00–${bestVentilationWindow.endHour}:00 & run purifier/exhaust`;
  recommendations.push({
    action: windowAction,
    actionHi: `खिड़की सिर्फ ${bestVentilationWindow.startHour}:00–${bestVentilationWindow.endHour}:00 बजे खोलें और प्यूरीफायर/एग्जॉस्ट चलाएँ`,
    receipt: {
      id: 'rec-window-purifier',
      whatChanged: windowAction,
      impactHeadline: `${primaryMember.name}'s daily PM2.5 dose drops ~${Math.round(indoorDeltas.deltaPercent.p50)}% (range ${Math.round(indoorDeltas.deltaPercent.p10)}–${Math.round(indoorDeltas.deltaPercent.p90)}%)`,
      deltaPercent: indoorDeltas.deltaPercent,
      deltaDoseUg: indoorDeltas.deltaUg,
      assumptions: [
        `Room leakiness (${room.leakiness}): base ACH = ${VENTILATION.indoorPhysicsDefaults.leakinessAch[room.leakiness]} h⁻¹`,
        `Target clean air delivery rate >= 300 m³/h with kitchen exhaust fan on during cooking`,
        `Peak afternoon boundary layer (${bestStartSlot.boundaryLayerHeightM} m) yields lowest outdoor PM2.5 (${bestVentilationWindow.avgOutdoorPm25} µg/m³)`,
      ],
      confidence: forecast.sourceQuality === 'live' ? 'High' : 'Medium',
      sources: [
        { label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url },
        {
          label: 'US EPA Indoor Air Guide',
          url: 'https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home',
        },
      ],
      disclaimer: BENCHMARKS.medicalDisclaimer,
    },
  });

  const peakOutdoorPm25 = Number(Math.max(...outdoor24, 0).toFixed(1));
  return {
    hourlySlots,
    bestVentilationWindow,
    safestOutdoorHour: { hourOfDay: safestSlot.hourOfDay, pm25: safestSlot.outdoorPm25 },
    recommendations,
    emergencyTriggered: peakOutdoorPm25 >= BENCHMARKS.emergencyPm25ThresholdUgM3,
    peakOutdoorPm25,
  };
}
