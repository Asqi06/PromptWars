import type { Language } from '@saanssaathi/schemas';
import { EN_DICT, type UiDictionary } from './en';
import { HI_DICT } from './hi';

export type { UiDictionary };

export const SUPPORTED_LANGUAGES: Array<{ code: Language; label: string; native: string; dir: 'ltr' | 'rtl' }> = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', dir: 'ltr' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', native: 'اردو', dir: 'rtl' },
];

const EXTRA_DICTS: Partial<Record<Language, UiDictionary>> = {};

export function registerLanguageDictionary(lang: Language, dict: UiDictionary): void {
  EXTRA_DICTS[lang] = dict;
}

export function getLanguageDir(lang: Language): 'ltr' | 'rtl' {
  return lang === 'ur' ? 'rtl' : 'ltr';
}

export function getDictionary(lang: Language): UiDictionary {
  if (lang === 'hi') return HI_DICT;
  return EXTRA_DICTS[lang] ?? EN_DICT;
}
