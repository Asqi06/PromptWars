import type { Language } from '@saanssaathi/schemas';
import { BN_DICT } from './bn';
import { EN_DICT, type UiDictionary } from './en';
import { GU_DICT } from './gu';
import { HI_DICT } from './hi';
import { PA_DICT } from './pa';
import { UR_DICT } from './ur';

export type { UiDictionary };

export const SUPPORTED_LANGUAGES: Array<{
  code: Language;
  label: string;
  native: string;
  dir: 'ltr' | 'rtl';
}> = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', dir: 'ltr' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', native: 'اردو', dir: 'rtl' },
];

const DICTS: Record<Language, UiDictionary> = {
  en: EN_DICT,
  hi: HI_DICT,
  gu: GU_DICT,
  bn: BN_DICT,
  pa: PA_DICT,
  ur: UR_DICT,
};

export function getLanguageDir(lang: Language): 'ltr' | 'rtl' {
  return lang === 'ur' ? 'rtl' : 'ltr';
}

export function getDictionary(lang: Language): UiDictionary {
  return DICTS[lang] ?? EN_DICT;
}
