import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AsistenteLanding, { SILENCIO_TIMEOUT_MS } from './AsistenteLanding';
import { PAUSA_FINALIZACION_MS, limpiarTextoParaVoz, seleccionarVozNatural } from './vozAsistente';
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

describe('AsistenteLanding (Mascota Foxi de voz)', () => {
  let trackStopSpy;
  let getUserMediaSpy;
  let recognitionInstances;
  let fallosInicioRestantes;

  beforeEach(() => {
    vi.clearAllMocks();
    recognitionInstances = [];
    fallosInicioRestantes = 0;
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
        this.start = vi.fn(() => {
          if (fallosInicioRestantes > 0) {
            fallosInicioRestantes -= 1;
            throw new Error('InvalidStateError');
          }
          this.onstart?.();
          this.onaudiostart?.();
        });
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

  it('activa el micrófono y la conversación continua al pulsar Hablar con el asistente', async () => {
    renderAsistente();
    expect(getUserMediaSpy).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });

    expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
    expect(recognitionInstances).toHaveLength(1);
    expect(recognitionInstances[0].lang).toBe('es-CR');
    expect(recognitionInstances[0].start).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('escucha de forma continua con resultados interinos, filtros de audio y vista previa', async () => {
    axiosClient.post.mockResolvedValue({
      data: { respuesta: 'El margen real es la ganancia después de costos.', presupuestoAgotado: false },
    });

    renderAsistente();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });

    expect(getUserMediaSpy).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const rec = recognitionInstances[0];
    expect(rec.continuous).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(rec.maxAlternatives).toBe(3);

    const interino = Object.assign([{ transcript: 'cómo funciona' }], { isFinal: false });
    await act(async () => {
      rec.onresult?.({ results: [interino] });
    });
    const coincidencias = screen.getAllByText(/cómo funciona/);
    expect(coincidencias.some((el) => el.className.includes('italic'))).toBe(true);
    expect(axiosClient.post).not.toHaveBeenCalled();

    const final = Object.assign([{ transcript: 'cómo funciona el margen real' }], { isFinal: true });
    await act(async () => {
      rec.onresult?.({ results: [final] });
    });

    await waitFor(
      () => expect(axiosClient.post).toHaveBeenCalledTimes(1),
      { timeout: PAUSA_FINALIZACION_MS + 1000 }
    );
    expect(axiosClient.post.mock.calls[0][1].pregunta).toBe('cómo funciona el margen real');

    // Tras la respuesta hablada, el micrófono se reabre solo para seguir conversando.
    await waitFor(() => expect(recognitionInstances.length).toBeGreaterThanOrEqual(2), {
      timeout: 2000,
    });
    expect(getUserMediaSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('se presenta como Foxi y habla con una velocidad más ágil', async () => {
    const utterances = [];
    window.speechSynthesis.speak = vi.fn((utt) => {
      utterances.push(utt);
      utt.onend?.();
    });
    axiosClient.post.mockResolvedValue({
      data: { respuesta: 'Hola, soy Foxi y te ayudo con MargenVivo.', presupuestoAgotado: false },
    });

    renderAsistente();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });
    expect(screen.getByText(/Hola, soy Foxi de MargenVivo/)).toBeTruthy();
    const rec = recognitionInstances[0];
    await act(async () => {
      rec.onresult?.({ results: [[{ transcript: 'Hola Foxi' }]] });
    });

    await waitFor(() => expect(utterances.length).toBeGreaterThan(0), {
      timeout: PAUSA_FINALIZACION_MS + 1500,
    });
    for (const utterance of utterances) {
      expect(utterance.rate).toBeGreaterThanOrEqual(1.2);
      expect(utterance.rate).toBeLessThanOrEqual(1.3);
    }
    expect(utterances.map((u) => u.text).join(' ')).toContain('Foxi');
  });

  it('reanuda el micrófono automáticamente si el navegador corta el reconocimiento', async () => {
    renderAsistente();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });
    expect(recognitionInstances).toHaveLength(1);

    await act(async () => {
      recognitionInstances[0].onend?.();
    });

    await waitFor(() => expect(recognitionInstances.length).toBe(2), { timeout: 1500 });
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('reintenta el arranque del micrófono si falla la primera vez sin cortar la conversación', async () => {
    fallosInicioRestantes = 1;
    renderAsistente();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });
    expect(recognitionInstances).toHaveLength(1);

    await waitFor(() => expect(recognitionInstances.length).toBeGreaterThanOrEqual(2), {
      timeout: 2000,
    });
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('reconecta automáticamente ante un error transitorio de red', async () => {
    renderAsistente();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });

    await act(async () => {
      recognitionInstances[0].onerror?.({ error: 'network' });
    });

    await waitFor(() => expect(recognitionInstances.length).toBeGreaterThanOrEqual(2), {
      timeout: 2500,
    });
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('vuelve a escuchar aunque speechSynthesis no dispare onend', async () => {
    vi.useFakeTimers();
    axiosClient.post.mockResolvedValue({
      data: { respuesta: 'Hola.', presupuestoAgotado: false },
    });
    window.speechSynthesis.speak = vi.fn();

    renderAsistente();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });
    const rec = recognitionInstances[0];
    await act(async () => {
      rec.onresult?.({ results: [[{ transcript: 'Hola' }]] });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSA_FINALIZACION_MS + 4500 + 800);
    });

    expect(axiosClient.post).toHaveBeenCalledTimes(1);
    expect(recognitionInstances.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: /detener conversación por voz/i })).toBeTruthy();
  });

  it('prepara el texto para una voz más natural y elige la mejor voz en español', () => {
    const texto = limpiarTextoParaVoz(
      '**Margen real** del CPP según [el BCCR](https://bccr.fi.cr) en AG-02: 18% en CRC 🦊'
    );
    expect(texto).toContain('costo promedio ponderado');
    expect(texto).toContain('Banco Central de Costa Rica');
    expect(texto).toContain('Agente 2');
    expect(texto).toContain('18 por ciento');
    expect(texto).toContain('colones');
    expect(texto).not.toContain('http');
    expect(texto).not.toContain('🦊');

    const voz = seleccionarVozNatural([
      { name: 'Google español', lang: 'es-ES', localService: false },
      { name: 'Microsoft Dalia Online (Natural)', lang: 'es-CR', localService: false },
      { name: 'Voz robot', lang: 'es-MX', localService: true },
    ]);
    expect(voz.name).toBe('Microsoft Dalia Online (Natural)');
  });

  it('pasa a estado apagado tras 20 s de silencio y libera el micrófono', async () => {
    vi.useFakeTimers();
    renderAsistente();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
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
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hablar con el asistente/i }));
    });

    for (let i = 1; i <= 4; i += 1) {
      await waitFor(() => expect(recognitionInstances.length).toBeGreaterThanOrEqual(i), {
        timeout: 2500,
      });
      const rec = recognitionInstances[i - 1];
      await act(async () => {
        rec.onresult?.({
          results: [[{ transcript: `Pregunta ${i} sobre MargenVivo` }]],
        });
      });
      if (i < 4) {
        await waitFor(() => expect(axiosClient.post).toHaveBeenCalledTimes(i), { timeout: 2500 });
      }
    }

    await waitFor(() => {
      expect(axiosClient.post).toHaveBeenCalledTimes(3);
      expect(screen.getByText(/límite de 3 consultas cada 10 minutos/i)).toBeTruthy();
    });
  });
});
