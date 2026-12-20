import { EN_BUNDLE } from './locales/en';
import { PART1_LOCALES } from './locales/part1';
import { PART2_LOCALES } from './locales/part2';
import { PART3_LOCALES } from './locales/part3';
import type { LanguageCode, TranslationBundle } from './types';

export * from './types';
export { EN_BUNDLE };

function withFallback(partial: Partial<TranslationBundle>): TranslationBundle {
  return { ...EN_BUNDLE, ...partial };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: EN_BUNDLE,
  sw: withFallback(PART1_LOCALES.sw),
  fr: withFallback(PART1_LOCALES.fr),
  ar: withFallback(PART1_LOCALES.ar),
  es: withFallback(PART2_LOCALES.es),
  pt: withFallback(PART2_LOCALES.pt),
  de: withFallback(PART2_LOCALES.de),
  it: withFallback(PART2_LOCALES.it),
  zh: withFallback(PART3_LOCALES.zh),
  hi: withFallback(PART3_LOCALES.hi),
  lg: withFallback(PART1_LOCALES.lg),
  tr: withFallback(PART2_LOCALES.tr),
  id: withFallback(PART3_LOCALES.id),
  ja: withFallback(PART3_LOCALES.ja),
  ko: withFallback(PART3_LOCALES.ko),
};

export function getTranslations(language: LanguageCode): TranslationBundle {
  return TRANSLATIONS[language] ?? EN_BUNDLE;
}
