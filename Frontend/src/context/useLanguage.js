import { createContext, useContext } from 'react';

export const LANGUAGE_STORAGE_KEY = 'mv_language';
export const SUPPORTED_LANGUAGES = ['es', 'en'];

export const LanguageContext = createContext(null);

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage debe usarse dentro de LanguageProvider');
  return ctx;
}
