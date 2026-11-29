import type { AirForecast, AirNow } from '@saanssaathi/schemas';

export interface AirStatusMeta {
  severity: 'good' | 'satisfactory' | 'moderate' | 'poor' | 'very_poor' | 'severe';
  pct: number;
  label: string;
  badge: string;
  border: string;
  summary: string;
}

export interface TomorrowOutlook {
  tomorrowPeak: number;
  morningMean: number;
  cleanestHour: number;
  cleanestPm25: number;
  deltaPeak: number;
}

/**
 * Formats an integer hour (0-23) into a human-friendly 12-hour clock label.
 */
export function formatHourAmPm(hour: number): string {
  const normalized = ((Math.trunc(hour) % 24) + 24) % 24;
  const suffix = normalized >= 12 ? 'PM' : 'AM';
  const twelve = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${twelve}:00 ${suffix}`;
}

/**
 * Formats the live air-data provider label transparently for UI status badges.
 */
export function formatProviderBadge(
  provider: string,
  sourceQuality: AirNow['sourceQuality'],
  offline = false,
): string {
  if (offline) return 'Offline Saved Plan';
  if (sourceQuality === 'estimated') return 'Estimated Baseline';
  if (provider.toLowerCase().includes('openaq')) return 'Live Open-Meteo + OpenAQ';
  return 'Live Open-Meteo';
}

/**
 * Maps an outdoor PM2.5 concentration (µg/m³) to accessible, colour-blind-safe UI metadata.
 */
export function getAirStatusMeta(pm25: number, isHindi = false): AirStatusMeta {
  if (pm25 <= 30) {
    return {
      severity: 'good',
      pct: 12,
      label: isHindi ? 'अच्छी हवा (Good)' : 'Good Air',
      badge: 'bg-emerald-700 text-white',
      border: 'border-emerald-400 bg-emerald-50/70',
      summary: isHindi
        ? 'आज हवा साफ़ है — बाहर टहलना और खिड़कियाँ खोलना सुरक्षित है।'
        : 'Safe for outdoor walks and open windows.',
    };
  }
  if (pm25 <= 60) {
    return {
      severity: 'satisfactory',
      pct: 28,
      label: isHindi ? 'संतोषजनक हवा (Satisfactory)' : 'Satisfactory',
      badge: 'bg-teal-700 text-white',
      border: 'border-teal-400 bg-teal-50/70',
      summary: isHindi
        ? 'हवा सामान्य है; संवेदनशील लोग सुबह की हल्की धुंध में सावधानी रखें।'
        : 'Generally comfortable; sensitive people watch morning haze.',
    };
  }
  if (pm25 <= 90) {
    return {
      severity: 'moderate',
      pct: 46,
      label: isHindi ? 'मध्यम हवा (Be Careful)' : 'Moderate Air',
      badge: 'bg-amber-700 text-white',
      border: 'border-amber-400 bg-amber-50/70',
      summary: isHindi
        ? 'अस्थमा वाले बच्चे और बुजुर्ग तेज़ कसरत से बचें।'
        : 'Kids with asthma and elders should avoid heavy outdoor running.',
    };
  }
  if (pm25 <= 120) {
    return {
      severity: 'poor',
      pct: 64,
      label: isHindi ? 'खराब हवा — N95 पहनें' : 'Poor — Wear N95',
      badge: 'bg-orange-700 text-white',
      border: 'border-orange-400 bg-orange-50/70',
      summary: isHindi
        ? 'बाहर जाते समय फ़िटेड N95 पहनें और खिड़की सिर्फ़ दोपहर में खोलें।'
        : 'Wear a fitted N95 outdoors and open windows only in the afternoon.',
    };
  }
  if (pm25 <= 250) {
    return {
      severity: 'very_poor',
      pct: 82,
      label: isHindi ? 'बहुत खराब हवा — N95 पहनें' : 'Very Poor — Wear N95',
      badge: 'bg-orange-800 text-white',
      border: 'border-orange-400 bg-orange-50/70',
      summary: isHindi
        ? 'खिड़कियाँ बंद रखें, कमरे में प्यूरीफायर चलाएँ और बाहर N95 पहनें।'
        : 'Keep windows closed most of the day and run indoor filtration.',
    };
  }
  return {
    severity: 'severe',
    pct: 95,
    label: isHindi ? 'गंभीर हवा — घर में रहें' : 'Severe Air — Stay Indoors',
    badge: 'bg-red-800 text-white',
    border: 'border-red-500 bg-red-50/80',
    summary: isHindi
      ? 'खिड़की-दरवाज़े बंद रखें, प्यूरीफायर चलाएँ और बाहर जाने से बचें।'
      : 'Stay indoors, seal gaps, run filtration, and wear fitted N95 for essential trips.',
  };
}

/**
 * Extracts tomorrow's 24h peak, morning school-commute mean (7-9 AM), and cleanest window
 * from a 48-hour forecast for the Evening-Before Smog Nudge.
 */
export function computeTomorrowOutlook(
  forecast: AirForecast,
  todayPeakPm25: number,
): TomorrowOutlook | null {
  if (forecast.hourly.length < 36) return null;
  const tomorrowHours = forecast.hourly.slice(24, 48);
  if (tomorrowHours.length === 0) return null;

  const tomorrowPeak = Math.round(Math.max(...tomorrowHours.map((h) => h.pm25)));
  const morningSlots = tomorrowHours.filter((h) => h.hourOfDay >= 7 && h.hourOfDay <= 9);
  const morningMean =
    morningSlots.length > 0
      ? Math.round(morningSlots.reduce((sum, h) => sum + h.pm25, 0) / morningSlots.length)
      : tomorrowPeak;

  let cleanest = tomorrowHours[0]!;
  for (const slot of tomorrowHours) {
    if (slot.pm25 < cleanest.pm25) cleanest = slot;
  }

  return {
    tomorrowPeak,
    morningMean,
    cleanestHour: cleanest.hourOfDay,
    cleanestPm25: Math.round(cleanest.pm25),
    deltaPeak: tomorrowPeak - Math.round(todayPeakPm25),
  };
}

/**
 * Builds a clean, WhatsApp-ready daily family air brief grounded in verified physics outputs.
 */
export function buildWhatsAppFamilyBrief(params: {
  cityLabel: string;
  outdoorPm25: number;
  statusLabel: string;
  windowStartHour: number;
  windowEndHour: number;
  safestOutdoorHour: number;
  memberName: string;
  baselineDoseUg: number;
  simulatedDoseUg: number;
  savedPct: number;
  tomorrowOutlook: TomorrowOutlook | null;
}): string {
  const winStart = formatHourAmPm(params.windowStartHour);
  const winEnd = formatHourAmPm(params.windowEndHour);
  const safeHr = formatHourAmPm(params.safestOutdoorHour);
  const lines = [
    `*SaansSaathi Family Air Brief — ${params.cityLabel}*`,
    `Outdoor PM2.5: ${Math.round(params.outdoorPm25)} µg/m³ (${params.statusLabel})`,
    `Best Window Opening: ${winStart} – ${winEnd}`,
    `Safest Outdoor Hour: ${safeHr}`,
    `${params.memberName}'s 24h Inhaled Dose: ${Math.round(params.baselineDoseUg)} µg → ${Math.round(params.simulatedDoseUg)} µg (-${params.savedPct}%)`,
    params.tomorrowOutlook
      ? `Tomorrow Morning (7–9 AM) Forecast: ~${params.tomorrowOutlook.morningMean} µg/m³ (Cleanest: ${formatHourAmPm(params.tomorrowOutlook.cleanestHour)})`
      : '',
    'Verified by SaansSaathi Exposure Physics Engine (WHO 2021 15 µg/m³ benchmark).',
  ].filter(Boolean);
  return lines.join('\n');
}
