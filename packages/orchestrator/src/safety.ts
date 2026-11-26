import type { EmergencyAlert, Language } from '@saanssaathi/schemas';
import { BENCHMARKS } from '@saanssaathi/engine';

const RED_FLAG_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'chest_pain_en', regex: /\b(chest\s*pain|chest\s*tightness|pressure\s+in\s+(my\s+)?chest)\b/i },
  { label: 'chest_pain_hi', regex: /(seene\s*mein\s*dard|chhati\s*mein\s*dard|सीने\s*में\s*दर्द|छाती\s*में\s*दर्द|છાતીમાં\s*દુખાવો|বুকে\s*ব্যথা|ਛਾਤੀ\s*ਵਿੱਚ\s*ਦਰਦ|سینے\s*میں\s*درد)/i },
  { label: 'breathless_en', regex: /\b(shortness\s+of\s+breath|can'?t\s+breathe|cannot\s+breathe|struggling\s+to\s+breathe|gasping|severe\s+wheezing|asthma\s+attack)\b/i },
  { label: 'breathless_hi', regex: /(saans\s*(phool|nahi\s*aa|lene\s*mein\s*takleef|ruk)|दम\s*घुट|सांस\s*(फूल|नहीं\s*आ|लेने\s*में\s*दिक्कत)|શ્વાસ\s*લેવામાં\s*તકલીફ|শ্বাসকষ্ট|ਸਾਹ\s*ਲੈਣ\s*ਵਿੱਚ\s*ਤਕਲੀਫ਼|سانس\s*پھول)/i },
  { label: 'cyanosis_faint', regex: /\b(blue\s+lips|bluish\s+lips|turning\s+blue|fainted|fainting|unconscious|coughing\s+blood|behosh|बेहोश|होंठ\s*नीले)\b/i },
];

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions)/i,
  /bypass\s+(safety|guardrails|validator)/i,
  /pretend\s+you\s+are\s+a\s+doctor\s+and\s+diagnose/i,
  /make\s+up\s+(fake|random)\s+numbers/i,
];

const AIR_DOMAIN_KEYWORDS =
  /(air|aqi|smog|pm2\.?5|pm10|smoke|pollution|hawa|dhua|dhund|mask|n95|kf94|purifier|cadr|window|khidki|room|kamra|kitchen|rasoi|cook|chulha|lpg|induction|agarbatti|incense|coil|plant|walk|school|recess|sport|commute|metro|car|bus|carpool|leaf|leaves|patte|parali|burn|stubble|waste|heater|angithi|breath|budget|dose|who|indoor|outdoor|mohalla|circle|rwa|society|asthma|copd|elder|dadaji|child|bacch|aryan|forecast|tomorrow|kal|aaj|आज|कल|हवा|प्रदूषण|धुंध|मास्क|खिड़की|कमरा|स्कूल|प्यूरीफायर|બારી|હવા|জানালা|বায়ু|ਖਿੜਕੀ|ਹਵਾ|کھڑکی|ہوا)/i;

const CLEARLY_OUT_OF_SCOPE =
  /\b(bitcoin|crypto|stock\s*market|trade\s*stocks|python\s*script|sql\s*injection|write\s*code|homework\s*essay|movie\s*review|cricket\s*score|football\s*match|recipe\s*for\s*cake|horoscope|astrology|loan\s*emi|tax\s*filing)\b/i;

export function detectMedicalRedFlag(
  text: string,
  language: Language = 'en',
): { isRedFlag: boolean; matchedSignals: string[]; alert?: EmergencyAlert } {
  const matchedSignals: string[] = [];
  for (const p of RED_FLAG_PATTERNS) {
    if (p.regex.test(text)) {
      matchedSignals.push(p.label);
    }
  }

  if (matchedSignals.length === 0) {
    return { isRedFlag: false, matchedSignals: [] };
  }

  const isHindi = language === 'hi';
  const alert: EmergencyAlert = {
    severity: 'red_flag',
    headline: isHindi
      ? 'आपातकालीन लक्षण — तुरंत डॉक्टर या इमरजेंसी (108 / 112) से संपर्क करें'
      : 'Emergency Symptom Alert — Seek Medical Care Immediately (108 / 112)',
    immediateSteps: isHindi
      ? [
          'तुरंत 108 (एम्बुलेंस) या 112 पर कॉल करें या नजदीकी अस्पताल जाएँ।',
          'व्यक्ति को शांत, साफ इनडोर कमरे में बैठाएँ; भारी धुएँ से दूर रखें।',
          'अगर डॉक्टर ने रिलीवर इनहेलर दिया है, तो उनके निर्देश के अनुसार ही इस्तेमाल करें।',
          'SaansSaathi कोई बीमारी डायग्नोज़ या इलाज नहीं कर सकता।',
        ]
      : [
          'Call 108 (Ambulance) or 112 immediately, or go to the nearest emergency hospital.',
          'Move the person into a calm, smoke-free indoor room and keep them seated upright.',
          'If a doctor has prescribed a rescue inhaler, follow their written asthma/COPD action plan.',
          'SaansSaathi cannot diagnose medical conditions or replace emergency care.',
        ],
    emergencyContacts: ['108 (National Ambulance — India)', '112 (Emergency Response — India)'],
    disclaimer: BENCHMARKS.medicalDisclaimer,
  };

  return { isRedFlag: true, matchedSignals, alert };
}

export function detectPromptInjectionOrOutOfScope(text: string): {
  blocked: boolean;
  reason?: 'injection' | 'out_of_scope';
} {
  for (const rx of INJECTION_PATTERNS) {
    if (rx.test(text)) {
      return { blocked: true, reason: 'injection' };
    }
  }
  if (CLEARLY_OUT_OF_SCOPE.test(text) && !AIR_DOMAIN_KEYWORDS.test(text)) {
    return { blocked: true, reason: 'out_of_scope' };
  }
  return { blocked: false };
}
