import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { EN_TRANSLATIONS, type TranslationDictionary, type TranslationKey } from './en';
import { RU_TRANSLATIONS } from './ru';
import type { AppLanguage } from '../../shared/types';

export { EN_TRANSLATIONS, RU_TRANSLATIONS };
export type { TranslationDictionary, TranslationKey };

const DICTIONARIES: Record<AppLanguage, TranslationDictionary> = {
  en: EN_TRANSLATIONS,
  ru: RU_TRANSLATIONS
};

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = DICTIONARIES[language] ?? EN_TRANSLATIONS;
  let template = dict[key] ?? EN_TRANSLATIONS[key] ?? key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }
  return template;
}

export interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'en',
  setLanguage: () => undefined,
  t: (key, params) => translate('en', key, params)
});

export interface I18nProviderProps {
  language: AppLanguage;
  onChangeLanguage: (next: AppLanguage) => void;
  children: ReactNode;
}

export function I18nProvider({ language, onChangeLanguage, children }: I18nProviderProps) {
  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage: onChangeLanguage,
      t: (key, params) => translate(language, key, params)
    }),
    [language, onChangeLanguage]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
