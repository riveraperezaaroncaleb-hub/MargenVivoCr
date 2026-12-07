import { useCallback, useEffect, useMemo, useState } from 'react';
import { LanguageContext, LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from './useLanguage';

function detectInitialLanguage() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (SUPPORTED_LANGUAGES.includes(fromUrl)) return fromUrl;
  } catch {
    // Si no se puede leer la URL se continúa con el resto de la detección.
  }
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (SUPPORTED_LANGUAGES.includes(saved)) return saved;
  } catch {
    // Si localStorage no está disponible se detecta con el navegador.
  }
  const browserLanguage =
    (typeof navigator !== 'undefined' && navigator.language) || 'es';
  return String(browserLanguage).toLowerCase().startsWith('en') ? 'en' : 'es';
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignorar si localStorage no está disponible.
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    if (SUPPORTED_LANGUAGES.includes(next)) setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((current) => (current === 'es' ? 'en' : 'es'));
  }, []);

  const value = useMemo(() => ({ lang, setLang, toggleLang }), [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
