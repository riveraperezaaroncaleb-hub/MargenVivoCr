import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AsistenteLanding, { SILENCIO_TIMEOUT_MS } from './AsistenteLanding';
import axiosClient from '../../api/axiosClient';

vi.mock('../../api/axiosClient', () => ({
  default: {
    post: vi.fn(),
  },
}));

function renderAsistente() {
  return render(
    <MemoryRouter>
      <AsistenteLanding />
    </MemoryRouter>
  );
}

describe('AsistenteLanding (Mascota Zorro de voz)', () => {
  let trackStopSpy;
  let getUserMediaSpy;
  let recognitionInstances;

  beforeEach(() => {
    vi.clearAllMocks();
    recognitionInstances = [];
    trackStopSpy = vi.fn();
    getUserMediaSpy = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: trackStopSpy }],
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaSpy },
    });

    window.SpeechRecognition = class MockSpeechRecognition {
      constructor() {
        this.lang = '';
        this.interimResults = false;
        this.maxAlternatives = 1;
        this.start = vi.fn();
        this.stop = vi.fn();
        recognitionInstances.push(this);
      }
    };
    delete window.webkitSpeechRecognition;

    window.speechSynthesis = {
      cancel: vi.fn(),
      speak: vi.fn((utt) => {
        utt.onend?.();
      }),
      getVoices: vi.fn(() => [{ lang: 'es-CR', name: 'Voz CR' }]),
    };
    window.SpeechSynthesisUtterance = function MockUtterance(text) {
      this.text = text;
      this.lang = '';
      this.voice = null;
      this.onend = null;
      this.onerror = null;
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    delete window.SpeechRecognition;
  });

  it('muestra mensaje claro y oculta botón de micrófono cuando no hay soporte de voz', () => {
    delete window.SpeechRecognition;
    renderAsistente();

    fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    expect(screen.getByRole('status').textContent).toMatch(/no soporta reconocimiento de voz/i);
    expect(screen.queryByRole('button', { name: /iniciar conversación por voz/i })).toBeNull();
  });

  it('solicita permiso de micrófono solo cuando el usuario toca el botón', async () => {
    renderAsistente();
    expect(getUserMediaSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    expect(getUserMediaSpy).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /iniciar conversación por voz/i }));
    });
    expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
    expect(recognitionInstances[0].lang).toBe('es-CR');
  });

  it('pasa a estado apagado tras 20 s de silencio y libera el micrófono', async () => {
    vi.useFakeTimers();
    renderAsistente();

    fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /iniciar conversación por voz/i }));
    });

    expect(recognitionInstances).toHaveLength(1);

    await act(async () => {
      vi.advanceTimersByTime(SILENCIO_TIMEOUT_MS);
    });

    expect(recognitionInstances[0].stop).toHaveBeenCalled();
    expect(trackStopSpy).toHaveBeenCalled();
    expect(screen.getByText('Me quedo en silencio')).toBeTruthy();
    expect(screen.getByText('Estoy descansando. Toca el micrófono para hablar')).toBeTruthy();
  });

  it('respeta el límite de presupuesto de 3 preguntas sin llamar al modelo en la 4ta', async () => {
    axiosClient.post.mockResolvedValue({
      data: { respuesta: 'Respuesta sobre MargenVivo.', presupuestoAgotado: false },
    });

    renderAsistente();
    fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));

    for (let i = 1; i <= 4; i += 1) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /iniciar conversación por voz/i }));
      });
      const rec = recognitionInstances[recognitionInstances.length - 1];
      await act(async () => {
        rec.onresult?.({
          results: [[{ transcript: `Pregunta ${i} sobre MargenVivo` }]],
        });
      });
    }

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(3);
      expect(screen.getByText(/límite de 3 consultas cada 10 minutos/i)).toBeTruthy();
    });
  });
});
