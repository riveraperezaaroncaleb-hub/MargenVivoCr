import { useRef } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { usePageTranslation } from './usePageTranslation';

const TRADUCCIONES = {
  'Hola mundo': 'Hello world',
  'Cerrar sesión': 'Sign out',
  Salir: 'Exit',
};

function PaginaDemo({ lang }) {
  const ref = useRef(null);
  usePageTranslation(ref, lang);
  return (
    <div ref={ref}>
      <p>Hola mundo</p>
      <button type="button" aria-label="Cerrar sesión">
        Salir
      </button>
    </div>
  );
}

describe('usePageTranslation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        const q = new URL(url).searchParams.get('q');
        return {
          ok: true,
          json: async () => ({ responseData: { translatedText: TRADUCCIONES[q] ?? q } }),
        };
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('traduce el contenido al inglés usando la API externa', async () => {
    render(<PaginaDemo lang="en" />);

    await waitFor(() => expect(screen.getByText('Hello world')).toBeInTheDocument());
    expect(screen.getByText('Exit')).toBeInTheDocument();
    expect(screen.getByLabelText('Sign out')).toBeInTheDocument();
  });

  it('restaura el texto original al volver a español', async () => {
    const { rerender } = render(<PaginaDemo lang="en" />);
    await waitFor(() => expect(screen.getByText('Hello world')).toBeInTheDocument());

    rerender(<PaginaDemo lang="es" />);

    await waitFor(() => expect(screen.getByText('Hola mundo')).toBeInTheDocument());
    expect(screen.getByText('Salir')).toBeInTheDocument();
    expect(screen.getByLabelText('Cerrar sesión')).toBeInTheDocument();
  });
});
