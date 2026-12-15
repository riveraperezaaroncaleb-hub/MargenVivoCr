import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AsistenteLanding from './AsistenteLanding';
import axiosClient from '../../api/axiosClient';

vi.mock('../../api/axiosClient', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('AsistenteLanding (Sofía)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('abre y cierra el panel con el saludo inicial de Sofía', () => {
    render(<AsistenteLanding />);
    const toggle = screen.getByRole('button', { name: /hablar con sofía/i });

    expect(screen.queryByRole('region', { name: /chat con sofía/i })).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByRole('region', { name: /chat con sofía/i })).toBeTruthy();
    expect(screen.getByText(/Hola, soy Sofía/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /cerrar chat con sofía/i }));
    expect(screen.queryByRole('region', { name: /chat con sofía/i })).toBeNull();
  });

  it('no llama a la API si la pregunta está vacía', () => {
    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /hablar con sofía/i }));

    const form = screen.getByRole('textbox', { name: /escribe tu pregunta/i }).closest('form');
    fireEvent.submit(form);
    expect(axiosClient.post).not.toHaveBeenCalled();
  });

  it('envía la pregunta y muestra la respuesta de Sofía', async () => {
    axiosClient.post.mockResolvedValue({
      data: {
        agente: 'Sofía',
        respuesta: 'MargenVivo calcula el CPP automáticamente.',
        citas: ['Base de conocimiento oficial de MargenVivo CR'],
      },
    });

    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /hablar con sofía/i }));

    const input = screen.getByRole('textbox', { name: /escribe tu pregunta/i });
    fireEvent.change(input, { target: { value: '¿Qué es CPP?' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(screen.getByText('MargenVivo calcula el CPP automáticamente.')).toBeTruthy();
    });
    expect(axiosClient.post).toHaveBeenCalledWith('/publico/chat', expect.objectContaining({ pregunta: '¿Qué es CPP?' }));
  });

  it('muestra mensaje amigable ante error 429', async () => {
    axiosClient.post.mockRejectedValue({ response: { status: 429 } });

    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /hablar con sofía/i }));

    const input = screen.getByRole('textbox', { name: /escribe tu pregunta/i });
    fireEvent.change(input, { target: { value: 'Hola' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Hiciste muchas preguntas, espera un minuto.');
    });
  });

  it('pierde el historial al desmontar el componente', async () => {
    axiosClient.post.mockResolvedValue({
      data: { respuesta: 'Respuesta temporal', citas: [] },
    });

    const { unmount } = render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /hablar con sofía/i }));
    const input = screen.getByRole('textbox', { name: /escribe tu pregunta/i });
    fireEvent.change(input, { target: { value: 'Pregunta efímera' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => expect(screen.getByText('Respuesta temporal')).toBeTruthy());
    unmount();

    render(<AsistenteLanding />);
    fireEvent.click(screen.getByRole('button', { name: /hablar con sofía/i }));
    expect(screen.queryByText('Respuesta temporal')).toBeNull();
  });
});
