import { createContext, useContext } from 'react';

export const STORAGE_KEY = 'mv_a11y_prefs';

export const DEFAULT_PREFS = {
  fontScale: 100, // 100 | 115 | 130
  highContrast: false,
  reducedMotion: false,
  readableSpacing: false,
};

export const AccessibilityContext = createContext(null);

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility debe usarse dentro de AccessibilityProvider');
  return ctx;
}
