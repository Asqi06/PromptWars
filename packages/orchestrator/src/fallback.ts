import type { AirForecast, CopilotRequest, CopilotResponse, Language } from '@saanssaathi/schemas';
import {
  BENCHMARKS,
  buildSmogDayPlan,
  computeExposureWithUncertainty,
  diagnoseRoom,
  evaluateSwaps,
} from '@saanssaathi/engine';

function localizedSummary(
  language: Language,
  memberName: string,
  outdoorPm25: number,
  whoPct: number,
  bestStart: number,
  bestEnd: number,
  savingP50: number,
  savingP10: number,
  savingP90: number,
): string {
  switch (language) {
    case 'hi':
      return `${memberName} का आज का अनुमानित PM2.5 डोज़ WHO 24h सीमा का ~${Math.round(whoPct)}% है (बाहरी औसत ${Math.round(outdoorPm25)} µg/m³)। खिड़की सिर्फ ${bestStart}:00–${bestEnd}:00 बजे खोलने और फ़िटेड N95/प्यूरीफायर इस्तेमाल करने से डोज़ ~${Math.round(savingP50)}% (${Math.round(savingP10)}–${Math.round(savingP90)}%) कम हो सकता है।`;
    case 'gu':
      return `${memberName} નો આજનો PM2.5 ડોઝ WHO મર્યાદાના ~${Math.round(whoPct)}% છે (બહારની હવા ${Math.round(outdoorPm25)} µg/m³). બારી માત્ર ${bestStart}:00–${bestEnd}:00 ખોલો — ડોઝ ~${Math.round(savingP50)}% (${Math.round(savingP10)}–${Math.round(savingP90)}%) ઘટી શકે છે.`;
    case 'bn':
      return `${memberName}-এর আজকের PM2.5 ডোজ WHO সীমার ~${Math.round(whoPct)}% (বাইরে ${Math.round(outdoorPm25)} µg/m³)। শুধু ${bestStart}:00–${bestEnd}:00 জানালা খুলুন ও N95 ব্যবহার করুন — ডোজ ~${Math.round(savingP50)}% (${Math.round(savingP10)}–${Math.round(savingP90)}%) কমতে পারে।`;
    case 'pa':
      return `${memberName} ਦਾ ਅੱਜ ਦਾ PM2.5 ਡੋਜ਼ WHO ਸੀਮਾ ਦਾ ~${Math.round(whoPct)}% ਹੈ (ਬਾਹਰੀ ਔਸਤ ${Math.round(outdoorPm25)} µg/m³)। ਖਿੜਕੀ ਸਿਰਫ਼ ${bestStart}:00–${bestEnd}:00 ਖੋਲ੍ਹੋ — ਡੋਜ਼ ~${Math.round(savingP50)}% (${Math.round(savingP10)}–${Math.round(savingP90)}%) ਘੱਟ ਸਕਦਾ ਹੈ।`;
    case 'ur':
      return `${memberName} کی آج کی متوقع PM2.5 خوراک WHO حد کا تقریباً ${Math.round(whoPct)}% ہے (باہر اوسط ${Math.round(outdoorPm25)} µg/m³)۔ کھڑکیاں صرف ${bestStart}:00–${bestEnd}:00 کھولیں اور N95 استعمال کریں — خوراک تقریباً ${Math.round(savingP50)}% (${Math.round(savingP10)}–${Math.round(savingP90)}%) کم ہو سکتی ہے۔`;
    default:
      return `${memberName}'s modelled PM2.5 dose today is ~${Math.round(whoPct)}% of the WHO 24h guideline (outdoor mean ${Math.round(outdoorPm25)} µg/m³). Shifting outdoor exposure and ventilating only ${bestStart}:00–${bestEnd}:00 lowers dose by ~${Math.round(savingP50)}% (range ${Math.round(savingP10)}–${Math.round(savingP90)}%).`;
  }
}

/**
 * Zero-LLM deterministic response generator backed 100% by @saanssaathi/engine.
 * Used when GEMINI_API_KEY is unset, offline, rate-limited, or if LLM fails numeric validation twice.
 */
export function buildDeterministicFallbackResponse(
  request: CopilotRequest,
  forecast: AirForecast,
): CopilotResponse {
  const lower = request.message.toLowerCase();
  const exposure = computeExposureWithUncertainty(request.profile, forecast, request.room, {
    samples: 150,
    seed: 2026,
  });
  const plan = buildSmogDayPlan(request.profile, forecast, request.room);
  const member = exposure.members[0]!;

  if (
    /(room|kamra|purifier|cadr|plant|cook|chulha|agarbatti|incense|box|corsi|कमरे|पौधे|प्यूरीफायर|रसोई|चूल्हा)/i.test(
      lower,
    )
  ) {
    const diag = diagnoseRoom(request.room, forecast);
    return {
      mode: 'fallback_deterministic',
      language: request.language,
      summary:
        request.language === 'hi'
          ? `आपके कमरे (${diag.simulation.roomVolumeM3} m³) का औसत इनडोर PM2.5 ${diag.simulation.meanPm25} µg/m³ है। इसके लिए ${diag.simulation.recommendedCadrM3h} m³/h CADR चाहिए (या ₹${diag.diyCorsiRosenthal.costInrRange[0]}–₹${diag.diyCorsiRosenthal.costInrRange[1]} का DIY Corsi-Rosenthal बॉक्स जो ~${diag.diyCorsiRosenthal.cadrM3hDefault} m³/h देता है)।`
          : `Your room (${diag.simulation.roomVolumeM3} m³) averages ${diag.simulation.meanPm25} µg/m³ indoor PM2.5. Recommended CADR is ${diag.simulation.recommendedCadrM3h} m³/h (or a DIY Corsi-Rosenthal box at ₹${diag.diyCorsiRosenthal.costInrRange[0]}–₹${diag.diyCorsiRosenthal.costInrRange[1]} delivering ~${diag.diyCorsiRosenthal.cadrM3hDefault} m³/h).`,
      actions: [
        {
          title: diag.simulation.isPurifierAdequate
            ? 'Purifier size is adequate — keep running on medium/high'
            : `Upgrade filtration to ~${diag.simulation.recommendedCadrM3h} m³/h CADR`,
          detail: diag.cookingHacks[0] ?? 'Keep exhaust fan running during cooking.',
        },
        {
          title: 'Indoor plants myth check',
          detail: diag.plantMythBuster.explanation,
        },
      ],
      impact_receipt: diag.receipt,
      emergency_alert: null,
      confidence: forecast.sourceQuality === 'live' ? 'High' : 'Medium',
      sources: diag.receipt.sources,
      usedFallback: true,
      toolsInvoked: ['simulate_room'],
      modelUsed: 'deterministic-physics-engine',
      groundingVerified: true,
    };
  }

  if (
    /(swap|metro|car|bus|carpool|leaf|leaves|patte|waste|induction|lpg|city|shehar)/i.test(lower)
  ) {
    const swaps = evaluateSwaps(request.profile, forecast, request.room);
    const top = swaps[0]!;
    return {
      mode: 'fallback_deterministic',
      language: request.language,
      summary:
        request.language === 'hi'
          ? `${top.titleHi}: ${top.honestyNoteHi}`
          : `${top.title}: ${top.honestyNote}`,
      actions: swaps.slice(0, 3).map((s) => ({
        title: request.language === 'hi' ? s.titleHi : s.title,
        detail: `Mera Dose: ~${Math.round(s.personalLedger.doseDeltaPercent.p50)}% | Shehar ka Kharcha: ${s.cityLedger.pm25GramsAvoidedPerDay}g PM2.5, ${s.cityLedger.co2eGramsAvoidedPerDay}g CO2e/day`,
      })),
      impact_receipt: top.receipt,
      emergency_alert: null,
      confidence: 'Medium',
      sources: top.receipt.sources,
      usedFallback: true,
      toolsInvoked: ['find_swaps'],
      modelUsed: 'deterministic-physics-engine',
      groundingVerified: true,
    };
  }

  const primaryRec = plan.recommendations[0]!;
  return {
    mode: 'fallback_deterministic',
    language: request.language,
    summary: localizedSummary(
      request.language,
      member.name,
      exposure.outdoorMeanPm25,
      member.whoPercentP50,
      plan.bestVentilationWindow.startHour,
      plan.bestVentilationWindow.endHour,
      primaryRec.receipt.deltaPercent.p50,
      primaryRec.receipt.deltaPercent.p10,
      primaryRec.receipt.deltaPercent.p90,
    ),
    actions: plan.recommendations.map((rec) => ({
      title: request.language === 'hi' ? rec.actionHi : rec.action,
      detail: rec.receipt.impactHeadline,
      timeWindow: `${plan.bestVentilationWindow.startHour}:00–${plan.bestVentilationWindow.endHour}:00`,
    })),
    impact_receipt: primaryRec.receipt,
    emergency_alert: plan.emergencyTriggered
      ? {
          severity: 'severe_smog',
          headline:
            request.language === 'hi'
              ? `गंभीर धुंध अलर्ट (पीक ${plan.peakOutdoorPm25} µg/m³)`
              : `Severe Smog Alert (Peak ${plan.peakOutdoorPm25} µg/m³)`,
          immediateSteps: [
            'Seal doors and windows outside the afternoon dip window.',
            'Run air purifier or DIY Corsi-Rosenthal box continuously.',
            'Use well-fitted N95/KF94 masks for any essential outdoor trip.',
          ],
          emergencyContacts: ['108 (Ambulance)', '112 (Emergency)'],
          disclaimer: BENCHMARKS.medicalDisclaimer,
        }
      : null,
    confidence: forecast.sourceQuality === 'live' ? 'High' : 'Medium',
    sources: primaryRec.receipt.sources,
    usedFallback: true,
    toolsInvoked: ['get_forecast', 'compute_exposure'],
    modelUsed: 'deterministic-physics-engine',
    groundingVerified: true,
  };
}
