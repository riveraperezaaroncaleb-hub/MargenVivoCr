import { useEffect, useState } from 'react';
import { AccessibilityContext, DEFAULT_PREFS, STORAGE_KEY } from './useAccessibility';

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
