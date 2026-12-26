import { z } from 'zod';

import { env } from '../utils/env';

export const SUPPORTED_LANGUAGE_CODES = ['de', 'en', 'fr', 'es', 'it', 'nl', 'pl', 'pt-BR', 'ja', 'ko', 'zh'] as const;

export type SupportedLanguageCodes = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export const APP_I18N_OPTIONS = {
  supportedLangs: SUPPORTED_LANGUAGE_CODES,
  sourceLang: 'en',
  defaultLocale: 'en-US',
} as const;

/**
 * The language used when nobody has chosen one. Distinct from `sourceLang`, which
 * must stay `en` because it is the language the translation catalogs are keyed on.
 */
export const getDefaultLanguage = (): SupportedLanguageCodes => {
  const language = SUPPORTED_LANGUAGE_CODES.find((code) => code === env('NEXT_PUBLIC_DEFAULT_LANGUAGE'));

  return language ?? 'fr';
};

export const ZSupportedLanguageCodeSchema = z.enum(SUPPORTED_LANGUAGE_CODES).catch(() => getDefaultLanguage());
