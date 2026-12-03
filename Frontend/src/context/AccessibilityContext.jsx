import { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'mv_a11y_prefs';

const DEFAULT_PREFS = {
  fontScale: 100, // 100 | 115 | 130
  highContrast: false,
  reducedMotion: false,
  readableSpacing: false,
};

const AccessibilityContext = createContext(null);

export function AccessibilityProvider({ children }) {
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignorar si localStorage no está disponible
    }

    const root = document.documentElement;
    root.style.fontSize = `${prefs.fontScale}%`;
    root.classList.toggle('a11y-high-contrast', prefs.highContrast);
    root.classList.toggle('a11y-reduce-motion', prefs.reducedMotion);
    root.classList.toggle('a11y-readable', prefs.readableSpacing);
  }, [prefs]);

  const setFontScale = (fontScale) => setPrefs((p) => ({ ...p, fontScale }));
  const toggleHighContrast = () => setPrefs((p) => ({ ...p, highContrast: !p.highContrast }));
  const toggleReducedMotion = () => setPrefs((p) => ({ ...p, reducedMotion: !p.reducedMotion }));
  const toggleReadableSpacing = () => setPrefs((p) => ({ ...p, readableSpacing: !p.readableSpacing }));
  const resetPrefs = () => setPrefs(DEFAULT_PREFS);

  return (
    <AccessibilityContext.Provider
      value={{
        prefs,
        setFontScale,
        toggleHighContrast,
        toggleReducedMotion,
        toggleReadableSpacing,
        resetPrefs,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility debe usarse dentro de AccessibilityProvider');
  return ctx;
}
