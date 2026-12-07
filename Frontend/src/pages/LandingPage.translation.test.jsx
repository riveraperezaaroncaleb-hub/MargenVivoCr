import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeContext } from '../context/ThemeContext';
import { LanguageProvider } from '../context/LanguageProvider';
import { LANGUAGE_STORAGE_KEY } from '../context/useLanguage';
import LandingPage from './LandingPage';

vi.mock('../components/shared/AnimatedOrbsBackground', () => ({ default: () => null }));
vi.mock('../components/shared/InteractiveLogoCube', () => ({ default: () => null }));

function renderLanding() {
  return render(
    <ThemeContext.Provider value={{ isDark: false, toggleTheme: () => {} }}>
      <LanguageProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </LanguageProvider>
    </ThemeContext.Provider>
  );
}

describe('LandingPage traducción ES/EN', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        const q = new URL(url).searchParams.get('q');
        return {
          ok: true,
          json: async () => ({ responseData: { translatedText: `EN:${q}` } }),
        };
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('traduce la landing al inglés al entrar', async () => {
    renderLanding();

    await waitFor(() =>
      expect(screen.getByText('EN:Tu margen, bajo control.')).toBeInTheDocument()
    );
    expect(screen.getByText('EN:Ir al panel')).toBeInTheDocument();
    expect(screen.getByText('EN:Ver capacidades')).toBeInTheDocument();
  });
});
