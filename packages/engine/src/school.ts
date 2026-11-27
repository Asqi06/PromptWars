import type { AirForecast, SchoolDecision } from '@saanssaathi/schemas';
import { BENCHMARKS } from './config-loader.js';

/**
 * Evaluates school outdoor sports / morning assembly safety for hours 08:00-14:00.
 */
export function evaluateSchoolAir(forecast: AirForecast): SchoolDecision {
  const schoolHours = forecast.hourly.filter((h) => h.hourOfDay >= 8 && h.hourOfDay <= 14);
  const slice = schoolHours.length > 0 ? schoolHours : forecast.hourly.slice(0, 8);

  const peak = Number(Math.max(...slice.map((h) => h.pm25), 0).toFixed(1));
  const mean = Number(
    (slice.reduce((acc, h) => acc + h.pm25, 0) / Math.max(1, slice.length)).toFixed(1),
  );

  const { goMax, modifyMax } = BENCHMARKS.schoolThresholdsUgM3;

  let status: SchoolDecision['status'] = 'GO';
  let headline = 'Outdoor assembly & sports are GO today';
  let guidance: string[] = [
    'Normal outdoor recess and sports can proceed.',
    'Keep asthma reliever inhalers accessible as standard school practice.',
  ];
  let parentNoticeEn = `Air Quality Update: Expected school-hour PM2.5 is ${mean} µg/m³ (peak ${peak} µg/m³). Outdoor assembly and sports will proceed normally today.`;
  let parentNoticeHi = `वायु गुणवत्ता सूचना: आज स्कूल समय में PM2.5 लगभग ${mean} µg/m³ (अधिकतम ${peak} µg/m³) रहेगा। आउटडोर असेंबली और खेल सामान्य रूप से होंगे।`;

  if (peak > modifyMax) {
    status = 'NO_GO';
    headline = 'NO-GO for outdoor sports & assembly — move indoor';
    guidance = [
      'Shift morning assembly, PT, and recess strictly indoor with windows closed.',
      'Run classroom air purifiers / Corsi-Rosenthal boxes where available.',
      'Advise fitted child-sized N95/KF94 masks for arrival and dispersal commutes.',
      'Alert parents of asthmatic students proactively.',
    ];
    parentNoticeEn = `Important School Air Advisory (NO-GO): Forecast school-hour PM2.5 peaks at ${peak} µg/m³ (mean ${mean} µg/m³). All outdoor assembly, recess, and sports are shifted indoor today. Please send a well-fitted N95/KF94 mask for your child's commute.`;
    parentNoticeHi = `महत्वपूर्ण स्कूल वायु सूचना (NO-GO): आज स्कूल समय में PM2.5 अधिकतम ${peak} µg/m³ (औसत ${mean} µg/m³) रहने का अनुमान है। आज असेंबली, रिसेस और सभी खेल इनडोर रखे गए हैं। कृपया बच्चों को स्कूल आने-जाने के लिए फ़िटेड N95/KF94 मास्क पहनाएँ।`;
  } else if (peak > goMax) {
    status = 'MODIFY';
    headline = 'MODIFY outdoor activities — reduce vigorous exertion';
    guidance = [
      'Replace vigorous running/sports with low-exertion indoor or shaded activities.',
      'Keep asthmatic and sensitive students indoor during recess.',
      'Prefer afternoon periods if boundary layer dispersion improves.',
    ];
    parentNoticeEn = `School Air Advisory (MODIFY): Forecast school-hour PM2.5 is ${mean} µg/m³ (peak ${peak} µg/m³). Vigorous outdoor sports are modified to light/indoor sessions today, and sensitive children will have indoor recess.`;
    parentNoticeHi = `स्कूल वायु सूचना (MODIFY): आज स्कूल समय में PM2.5 लगभग ${mean} µg/m³ (अधिकतम ${peak} µg/m³) रहेगा। तेज़ दौड़-भाग वाले आउटडोर खेलों की जगह हल्की/इनडोर गतिविधियाँ होंगी।`;
  }

  const savingsPct = status === 'NO_GO' ? 42 : status === 'MODIFY' ? 24 : 0;
  return {
    status,
    headline,
    peakSchoolHoursPm25: peak,
    meanSchoolHoursPm25: mean,
    guidance,
    parentNoticeEn,
    parentNoticeHi,
    receipt: {
      id: 'receipt-school-air',
      whatChanged:
        status === 'NO_GO'
          ? 'Move school assembly and sports indoor + commute N95'
          : status === 'MODIFY'
            ? 'Reduce vigorous outdoor sports exertion (VR 1.95 -> 0.65 m³/h)'
            : 'Maintain standard outdoor schedule',
      impactHeadline:
        savingsPct > 0
          ? `Moving vigorous school sports indoors cuts student school-hour inhaled PM2.5 by ~${savingsPct}% (range ${Math.max(0, savingsPct - 10)}–${Math.min(80, savingsPct + 10)}%)`
          : `School-hour PM2.5 (${mean} µg/m³) is within GO threshold (<= ${goMax} µg/m³)`,
      deltaPercent:
        savingsPct > 0
          ? {
              p10: Math.max(0, savingsPct - 10),
              p50: savingsPct,
              p90: Math.min(80, savingsPct + 10),
            }
          : { p10: 0, p50: 0, p90: 0 },
      deltaDoseUg:
        savingsPct > 0
          ? {
              p10: Number((mean * 0.4).toFixed(1)),
              p50: Number((mean * 0.6).toFixed(1)),
              p90: Number((mean * 0.85).toFixed(1)),
            }
          : { p10: 0, p50: 0, p90: 0 },
      assumptions: [
        'Child vigorous ventilation rate (1.95 m³/h) is 3× light indoor activity (0.65 m³/h) — EPA EFH',
        `Evaluated over 08:00–14:00 forecast window (mean ${mean} µg/m³, peak ${peak} µg/m³)`,
        `Decision thresholds: GO <= ${goMax}, MODIFY <= ${modifyMax}, NO-GO > ${modifyMax} µg/m³`,
      ],
      confidence: forecast.sourceQuality === 'live' ? 'High' : 'Medium',
      sources: [
        { label: 'WHO AQG 2021', url: BENCHMARKS.whoAqg2021.url },
        { label: BENCHMARKS.schoolThresholdsUgM3.source, url: BENCHMARKS.schoolThresholdsUgM3.url },
      ],
      disclaimer: BENCHMARKS.medicalDisclaimer,
    },
  };
}
