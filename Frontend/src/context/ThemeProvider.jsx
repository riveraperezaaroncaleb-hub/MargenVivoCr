import { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeContext } from './ThemeContext';

const STORAGE_KEY = 'margenvivo-theme';

function obtenerTemaInicial() {
  if (typeof window === 'undefined') return 'light';

  const actual = document.documentElement.getAttribute('data-theme');
  if (actual === 'dark' || actual === 'light') return actual;

  try {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (guardado === 'dark' || guardado === 'light') return guardado;
  } catch {
    return 'light';
  }

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(obtenerTemaInicial);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => {
      let guardado;
      try {
        guardado = localStorage.getItem(STORAGE_KEY);
      } catch {
        return;
      }
      if (!guardado) setTheme(event.matches ? 'dark' : 'light');
    };

    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  const aplicarTema = useCallback((siguiente) => {
    setTheme(siguiente);
    try {
      localStorage.setItem(STORAGE_KEY, siguiente);
    } catch {
      return;
    }
  }, []);

  const toggleTheme = useCallback(() => {
    aplicarTema(theme === 'dark' ? 'light' : 'dark');
  }, [aplicarTema, theme]);

  const value = useMemo(
    () => ({ theme, isDark: theme === 'dark', setTheme: aplicarTema, toggleTheme }),
    [aplicarTema, theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
