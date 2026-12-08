import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AsistenteLanding from './AsistenteLanding';

describe('AsistenteLanding', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('el botón abre y cierra el panel con el mensaje inicial', () => {
    render(<AsistenteLanding />);

    const boton = screen.getByRole('button', { name: /abrir asistente de margenvivo/i });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(boton);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText('Hola, soy el asistente de MargenVivo. ¿Qué quieres saber?')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cerrar asistente$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('el envío vacío no llama a la API', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<AsistenteLanding />);

    fireEvent.click(screen.getByRole('button', { name: /abrir asistente de margenvivo/i }));
    const form = screen.getByRole('textbox').closest('form');
    fireEvent.submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('un 429 muestra el mensaje correcto', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: 'Rate limit' }),
    });

    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /abrir asistente de margenvivo/i }));

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '¿Qué es MargenVivo?' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));

    await waitFor(() => {
      expect(screen.getByText('Hiciste muchas preguntas, espera un minuto')).toBeInTheDocument();
    });
  });

  it('el historial desaparece al desmontar el componente', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ respuesta: 'Respuesta de prueba [1].', citas: [{ indice: 1, titulo: 'Doc' }] }),
    });

    const { unmount } = render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /abrir asistente de margenvivo/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Pregunta temporal' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));

    await waitFor(() => {
      expect(screen.getByText('Respuesta de prueba [1].')).toBeInTheDocument();
    });

    unmount();

    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /abrir asistente de margenvivo/i }));
    expect(screen.queryByText('Pregunta temporal')).not.toBeInTheDocument();
    expect(screen.queryByText('Respuesta de prueba [1].')).not.toBeInTheDocument();
  });
});
