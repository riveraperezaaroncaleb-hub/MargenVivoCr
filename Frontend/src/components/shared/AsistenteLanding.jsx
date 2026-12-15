import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Laptop, Lightbulb, Mic, MicOff, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { PAUSA_FINALIZACION_MS, PAUSA_INTERINA_MS, dividirEnFrases, pausaTrasFrase, seleccionarVozNatural } from './vozAsistente';

export const SILENCIO_TIMEOUT_MS = 20_000;
export const SALUDO_INTERVALO_MS = 10_000;
export const PRESUPUESTO_MAX_PREGUNTAS = 3;
export const PRESUPUESTO_VENTANA_MS = 10 * 60 * 1000;

const POSES = {
  reposo: '/mascota/zorro-base.png',
  saludo: '/mascota/zorro-saludo.png',
  escuchando: '/mascota/zorro-saludo.png',
  pensando: '/mascota/zorro-pensando.png',
  respondiendo: '/mascota/zorro-senala.png',
  respuesta_completa: '/mascota/zorro-celebra.png',
  mostrando_info: '/mascota/zorro-laptop.png',
  apagado: '/mascota/zorro-base.png',
};

function obtenerSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function MascotaZorro({ estado, saludandoEnReposo, size = 'section' }) {
  const imagen =
    estado === 'reposo' && saludandoEnReposo ? POSES.saludo : POSES[estado] || POSES.reposo;

  const claseAnimacion =
    estado === 'apagado'
      ? 'opacity-60'
      : estado === 'escuchando'
        ? 'mv-zorro-escuchando'
        : estado === 'reposo'
          ? saludandoEnReposo
            ? 'mv-zorro-saludando'
            : 'mv-zorro-reposo'
          : '';

  const estiloTamano =
    size === 'modal'
      ? { width: 'clamp(120px, 24vw, 190px)', height: 'clamp(120px, 24vw, 190px)' }
      : { width: 'clamp(150px, 26vw, 240px)', height: 'clamp(150px, 26vw, 240px)' };

  return (
    <div className="relative inline-flex items-center justify-center select-none" style={estiloTamano}>
      {estado === 'escuchando' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-full bg-sky-400/20 ring-2 ring-sky-400/60"
        />
      )}

      <img
        src={imagen}
        alt={`Mascota zorro de MargenVivo en estado ${estado.replace('_', ' ')}`}
        className={`h-full w-full object-contain transition-opacity duration-300 ${claseAnimacion}`}
      />

      {estado === 'pensando' && (
        <span
          aria-hidden="true"
          className="mv-zorro-bombilla-fx absolute top-1 right-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/20 text-amber-400"
        >
          <Lightbulb className="h-5 w-5" />
        </span>
      )}

      {estado === 'respuesta_completa' && (
        <span
          aria-hidden="true"
          className="mv-zorro-check-fx absolute top-1 right-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#059669] text-white shadow-md"
        >
          <Check className="h-5 w-5" />
        </span>
      )}

      {estado === 'mostrando_info' && (
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0284C7] text-white shadow-md"
        >
          <Laptop className="h-4 w-4" />
        </span>
      )}
    </div>
  );
}

export default function AsistenteLanding() {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState('reposo');
  const [saludandoEnReposo, setSaludandoEnReposo] = useState(false);
  const [subtitulos, setSubtitulos] = useState([
    {
      rol: 'asistente',
      texto: 'Hola, soy el Zorro de MargenVivo. Tócame para conversar por voz sobre el sistema.',
    },
  ]);
  const [vozSilenciada, setVozSilenciada] = useState(false);
  const [avisoAceptado, setAvisoAceptado] = useState(false);
  const [marcasPresupuesto, setMarcasPresupuesto] = useState([]);
  const [preguntasRestantes, setPreguntasRestantes] = useState(PRESUPUESTO_MAX_PREGUNTAS);
  const [errorVoz, setErrorVoz] = useState('');
  const [transcripcionParcial, setTranscripcionParcial] = useState('');

  const sesionId = useId();
  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const silencioTimerRef = useRef(null);
  const finalizarEscuchaTimerRef = useRef(null);
  const hablaTokenRef = useRef(0);
  const celebraTimerRef = useRef(null);
  const listaRef = useRef(null);
  const vozPreferidaRef = useRef(null);

  const soporteReconocimiento = useMemo(() => Boolean(obtenerSpeechRecognition()), []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    const actualizarVoz = () => {
      const voces = window.speechSynthesis.getVoices?.() || [];
      vozPreferidaRef.current = seleccionarVozNatural(voces);
    };
    actualizarVoz();
    window.speechSynthesis.addEventListener?.('voiceschanged', actualizarVoz);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', actualizarVoz);
    };
  }, []);

  const limpiarSilencioTimer = useCallback(() => {
    if (silencioTimerRef.current) {
      clearTimeout(silencioTimerRef.current);
      silencioTimerRef.current = null;
    }
  }, []);

  const limpiarFinalizarEscuchaTimer = useCallback(() => {
    if (finalizarEscuchaTimerRef.current) {
      clearTimeout(finalizarEscuchaTimerRef.current);
      finalizarEscuchaTimerRef.current = null;
    }
  }, []);

  const liberarMicrofono = useCallback(() => {
    limpiarFinalizarEscuchaTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // noop
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      } catch {
        // noop
      }
      mediaStreamRef.current = null;
    }
  }, [limpiarFinalizarEscuchaTimer]);

  const hablar = useCallback(
    (texto, onFin) => {
      const token = ++hablaTokenRef.current;
      if (vozSilenciada || typeof window === 'undefined' || !window.speechSynthesis || !texto) {
        onFin?.();
        return;
      }
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const frases = dividirEnFrases(texto);
        if (frases.length === 0) {
          onFin?.();
          return;
        }
        const voces = synth.getVoices?.() || [];
        const vozEs = vozPreferidaRef.current || seleccionarVozNatural(voces);

        const hablarFrase = (idx) => {
          if (token !== hablaTokenRef.current) return;
          if (idx >= frases.length) {
            onFin?.();
            return;
          }
          const frase = frases[idx];
          const utterance = new SpeechSynthesisUtterance(frase);
          utterance.lang = vozEs?.lang || 'es-CR';
          if (vozEs) utterance.voice = vozEs;
          // Cadencia cercana a una conversación: velocidad pausada y pequeñas variaciones de tono.
          const variacion = (idx % 3) - 1;
          utterance.rate = 0.98 + variacion * 0.015;
          utterance.pitch = 1.02 + (idx % 2) * 0.02;
          utterance.volume = 0.96;

          let avanzado = false;
          const avanzar = () => {
            if (avanzado) return;
            avanzado = true;
            if (token !== hablaTokenRef.current) return;
            if (idx === frases.length - 1) {
              onFin?.();
              return;
            }
            setTimeout(() => hablarFrase(idx + 1), pausaTrasFrase(frase));
          };
          utterance.onend = avanzar;
          utterance.onerror = avanzar;
          synth.speak(utterance);
        };

        hablarFrase(0);
      } catch {
        onFin?.();
      }
    },
    [vozSilenciada]
  );

  const pasarAApagadoPorSilencio = useCallback(() => {
    limpiarSilencioTimer();
    liberarMicrofono();
    setTranscripcionParcial('');
    const mensajeSilencio = 'Me quedo en silencio';
    setSubtitulos((prev) => [...prev, { rol: 'asistente', texto: mensajeSilencio }]);
    setEstado('apagado');
    hablar(mensajeSilencio);
  }, [hablar, liberarMicrofono, limpiarSilencioTimer]);

  const reiniciarSilencioTimer = useCallback(() => {
    limpiarSilencioTimer();
    silencioTimerRef.current = setTimeout(() => {
      pasarAApagadoPorSilencio();
    }, SILENCIO_TIMEOUT_MS);
  }, [limpiarSilencioTimer, pasarAApagadoPorSilencio]);

  // Saludo periódico cada 10 s mientras está en reposo
  useEffect(() => {
    if (estado !== 'reposo') {
      return undefined;
    }
    const intervalo = setInterval(() => {
      setSaludandoEnReposo(true);
      setTimeout(() => setSaludandoEnReposo(false), 2200);
    }, SALUDO_INTERVALO_MS);
    return () => clearInterval(intervalo);
  }, [estado]);

  useEffect(() => {
    if (listaRef.current) {
      listaRef.current.scrollTop = listaRef.current.scrollHeight;
    }
  }, [subtitulos, abierto]);

  useEffect(() => {
    return () => {
      limpiarSilencioTimer();
      if (celebraTimerRef.current) clearTimeout(celebraTimerRef.current);
      hablaTokenRef.current += 1;
      liberarMicrofono();
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [liberarMicrofono, limpiarSilencioTimer]);

  const consultarAsistente = useCallback(
    async (textoTranscrito) => {
      const pregunta = textoTranscrito.trim();
      if (!pregunta) return;

      const ahora = Date.now();
      const vigentes = marcasPresupuesto.filter((ts) => ahora - ts < PRESUPUESTO_VENTANA_MS);
      setSubtitulos((prev) => [...prev, { rol: 'usuario', texto: pregunta }]);

      if (vigentes.length >= PRESUPUESTO_MAX_PREGUNTAS) {
        setPreguntasRestantes(0);
        const avisoTope =
          'Alcanzaste el límite de 3 consultas cada 10 minutos en esta sesión. Inicia sesión en MargenVivo o intenta de nuevo en unos minutos.';
        setEstado('mostrando_info');
        setSubtitulos((prev) => [...prev, { rol: 'asistente', texto: avisoTope }]);
        hablar(avisoTope);
        return;
      }

      const nuevasMarcas = [...vigentes, ahora];
      setMarcasPresupuesto(nuevasMarcas);
      setPreguntasRestantes(Math.max(0, PRESUPUESTO_MAX_PREGUNTAS - nuevasMarcas.length));
      setEstado('pensando');
      setErrorVoz('');

      try {
        const { data } = await axiosClient.post('/publico/chat', {
          sesionId,
          pregunta,
          historial: subtitulos.slice(-4),
        });

        const respuesta = data?.respuesta || 'No pude obtener respuesta en este momento.';
        setSubtitulos((prev) => [...prev, { rol: 'asistente', texto: respuesta }]);
        setEstado(data?.presupuestoAgotado ? 'mostrando_info' : 'respondiendo');

        hablar(respuesta, () => {
          setEstado('respuesta_completa');
          if (celebraTimerRef.current) clearTimeout(celebraTimerRef.current);
          celebraTimerRef.current = setTimeout(() => {
            setEstado((actual) => (actual === 'respuesta_completa' ? 'reposo' : actual));
          }, 2600);
        });
      } catch (err) {
        const status = err?.response?.status;
        const msg =
          status === 429
            ? 'Hiciste muchas preguntas, espera un minuto.'
            : 'No pude conectar con el asistente en este momento. Intenta de nuevo en unos segundos.';
        setErrorVoz(msg);
        setEstado('reposo');
      }
    },
    [hablar, marcasPresupuesto, sesionId, subtitulos]
  );

  const iniciarODetenerVoz = async () => {
    const SpeechRec = obtenerSpeechRecognition();
    if (!SpeechRec) return;

    if (estado === 'escuchando') {
      limpiarSilencioTimer();
      liberarMicrofono();
      setTranscripcionParcial('');
      setEstado('reposo');
      return;
    }

    setErrorVoz('');
    setAvisoAceptado(true);
    hablaTokenRef.current += 1;
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    // Solicitar permiso de micrófono SOLO cuando el usuario toca el botón.
    // Filtros de audio para reducir eco, ruido de fondo y nivelar la voz.
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        setErrorVoz('Necesito permiso del micrófono para escucharte. Habilítalo e intenta de nuevo.');
        setEstado('reposo');
        return;
      }
    }

    const rec = new SpeechRec();
    rec.lang = 'es-CR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    recognitionRef.current = rec;

    setTranscripcionParcial('');
    setEstado('escuchando');
    reiniciarSilencioTimer();

    let finalizado = false;
    let ultimoTexto = '';

    const finalizarEscucha = (texto) => {
      if (finalizado) return;
      const limpio = String(texto || '').trim();
      if (!limpio) return;
      finalizado = true;
      limpiarFinalizarEscuchaTimer();
      limpiarSilencioTimer();
      setTranscripcionParcial('');
      liberarMicrofono();
      consultarAsistente(limpio);
    };

    const programarFinalizacion = (retraso) => {
      limpiarFinalizarEscuchaTimer();
      finalizarEscuchaTimerRef.current = setTimeout(() => {
        finalizarEscucha(ultimoTexto);
      }, retraso);
    };

    rec.onresult = (event) => {
      let textoFinal = '';
      let textoInterino = '';
      let esResultadoSimple = false;

      for (const resultado of Array.from(event.results || [])) {
        const alternativas = Array.from(resultado || []);
        if (alternativas.length === 0) continue;
        const mejor = [...alternativas].sort((a, b) => (b.confidence || 0) - (a.confidence || 0))[0];
        const fragmento = String(mejor?.transcript || '').trim();
        if (!fragmento) continue;

        if (resultado.isFinal === false) {
          textoInterino = `${textoInterino} ${fragmento}`.trim();
        } else {
          textoFinal = `${textoFinal} ${fragmento}`.trim();
          if (resultado.isFinal === undefined) esResultadoSimple = true;
        }
      }

      ultimoTexto = `${textoFinal} ${textoInterino}`.trim();
      if (!ultimoTexto) return;

      reiniciarSilencioTimer();
      setTranscripcionParcial(ultimoTexto);

      if (esResultadoSimple) {
        finalizarEscucha(ultimoTexto);
      } else if (textoFinal) {
        programarFinalizacion(PAUSA_FINALIZACION_MS);
      } else {
        programarFinalizacion(PAUSA_INTERINA_MS);
      }
    };

    rec.onerror = (event) => {
      const tipo = event?.error;
      if (tipo === 'no-speech' || tipo === 'aborted') return;
      limpiarSilencioTimer();
      liberarMicrofono();
      setTranscripcionParcial('');
      let mensaje = 'No pude capturar tu voz. Toca el micrófono para intentar de nuevo.';
      if (tipo === 'not-allowed' || tipo === 'service-not-allowed') {
        mensaje = 'No tengo permiso para usar el micrófono. Habilítalo en el navegador e intenta de nuevo.';
      } else if (tipo === 'audio-capture') {
        mensaje = 'No encontré un micrófono disponible. Conecta uno e intenta de nuevo.';
      } else if (tipo === 'network') {
        mensaje = 'El reconocimiento de voz necesita conexión a internet. Revisa tu red e intenta de nuevo.';
      }
      setErrorVoz(mensaje);
      setEstado('reposo');
    };

    rec.onend = () => {
      if (finalizado || recognitionRef.current !== rec) return;
      // Si ya hay texto final pendiente de cerrar, dejamos que el temporizador lo procese.
      if (finalizarEscuchaTimerRef.current) return;
      limpiarSilencioTimer();
      liberarMicrofono();
      setTranscripcionParcial('');
      setEstado((prev) => (prev === 'escuchando' ? 'reposo' : prev));
    };

    try {
      rec.start();
    } catch {
      limpiarSilencioTimer();
      liberarMicrofono();
      setTranscripcionParcial('');
      setErrorVoz('No se pudo iniciar el reconocimiento de voz.');
      setEstado('reposo');
    }
  };

  const abrirVentana = () => {
    setAbierto(true);
    if (estado === 'apagado') {
      setEstado('reposo');
    }
  };

  const cerrarVentana = () => {
    limpiarSilencioTimer();
    hablaTokenRef.current += 1;
    liberarMicrofono();
    setTranscripcionParcial('');
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setAbierto(false);
    setEstado('reposo');
  };

  const toggleSilencioVoz = () => {
    const siguiente = !vozSilenciada;
    setVozSilenciada(siguiente);
    if (siguiente && typeof window !== 'undefined' && window.speechSynthesis) {
      hablaTokenRef.current += 1;
      window.speechSynthesis.cancel();
    }
  };

  const mostrandoSaludo = estado === 'reposo' && saludandoEnReposo;

  return (
    <section
      id="asistente"
      aria-labelledby="asistente-titulo"
      className="mx-auto max-w-7xl px-4 py-16 sm:px-8"
    >
      <div className="grid items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-2 dark:border-slate-700 dark:bg-slate-900">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
            Asistente
          </p>
          <h2
            id="asistente-titulo"
            className="mt-2 text-2xl font-bold text-[#0F172A] sm:text-4xl dark:text-[#F8FAFC]"
          >
            Conversa por voz sobre MargenVivo
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base dark:text-slate-300">
            Toca a nuestra mascota para preguntarle con tu voz cómo funciona el control de márgenes, inventario CPP,
            BCCR, Hacienda y seguridad en Costa Rica.
          </p>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-[#475569] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
            <p>
              Tu voz se convierte en texto en tu navegador y no guardamos audio. Consulta nuestra{' '}
              <Link to="/privacidad" className="font-semibold text-[#059669] underline dark:text-[#10B981]">
                Política de Privacidad (Ley 8968)
              </Link>
              .
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={abrirVentana}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#10B981]"
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
              Hablar con el asistente
            </button>
            <button
              type="button"
              onClick={() => {
                setEstado('mostrando_info');
                setAbierto(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <Laptop className="h-4 w-4" aria-hidden="true" />
              Ver info del sistema
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={abrirVentana}
            aria-label="Abrir asistente de voz MargenVivo"
            className="group flex min-h-[44px] min-w-[44px] flex-col items-center rounded-2xl p-4 transition-transform hover:scale-[1.02] motion-reduce:hover:scale-100"
          >
            <MascotaZorro estado={abierto ? estado : 'reposo'} saludandoEnReposo={mostrandoSaludo} />
            <span className="mt-2 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981]">
              Toca para hablar
            </span>
          </button>
        </div>
      </div>

      {abierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/75 p-0 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Asistente de voz MargenVivo"
        >
          <div
            className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F8FAFC] sm:h-auto sm:max-h-[80vh] sm:max-w-[720px] sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl dark:bg-[#0F172A] dark:sm:border-slate-700"
            style={{
              paddingTop: 'env(safe-area-inset-top)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <header className="flex items-center justify-between gap-3 bg-[#0F172A] px-4 py-3 text-[#F8FAFC] sm:px-6">
              <div>
                <h3 className="text-base font-bold">Asistente MargenVivo</h3>
                <p className="text-xs text-slate-300">
                  Consultas disponibles en esta sesión: {preguntasRestantes} de {PRESUPUESTO_MAX_PREGUNTAS}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSilencioVoz}
                  aria-label={vozSilenciada ? 'Activar lectura en voz alta' : 'Silenciar lectura en voz alta'}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700"
                >
                  {vozSilenciada ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={cerrarVentana}
                  aria-label="Cerrar asistente de voz"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>

            <div className="flex flex-col items-center border-b border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900">
              <MascotaZorro estado={estado} saludandoEnReposo={mostrandoSaludo} size="modal" />
              {estado === 'apagado' ? (
                <p className="mt-2 text-center text-sm font-medium text-[#475569] dark:text-slate-300">
                  Estoy descansando. Toca el micrófono para hablar
                </p>
              ) : (
                <p className="mt-2 text-center text-xs font-semibold uppercase tracking-wide text-[#059669] dark:text-[#10B981]">
                  {estado === 'escuchando'
                    ? 'Escuchando en español (CR)...'
                    : estado === 'pensando'
                      ? 'Pensando respuesta...'
                      : estado === 'respondiendo'
                        ? 'Respondiendo...'
                        : estado === 'respuesta_completa'
                          ? 'Respuesta completa'
                          : estado === 'mostrando_info'
                            ? 'Información del sistema'
                            : 'Listo para escucharte'}
                </p>
              )}
            </div>

            {!avisoAceptado && (
              <div className="mx-4 mt-3 rounded-xl border border-emerald-600/25 bg-emerald-50 p-3 text-xs text-slate-700 dark:bg-emerald-950/40 dark:text-slate-200">
                Tu voz se convierte en texto en tu navegador y no guardamos audio.{' '}
                <Link to="/privacidad" className="font-semibold text-[#059669] underline dark:text-[#10B981]">
                  Política de Privacidad (Ley 8968)
                </Link>
              </div>
            )}

            <div
              ref={listaRef}
              aria-live="polite"
              aria-label="Subtítulos de la conversación"
              className="flex-1 space-y-3 overflow-y-auto p-4 sm:px-6"
            >
              {subtitulos.map((item, idx) => (
                <div
                  key={`${item.rol}-${idx}`}
                  className={`flex ${item.rol === 'usuario' ? 'justify-end' : 'justify-start'}`}
                >
                  <p
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      item.rol === 'usuario'
                        ? 'bg-[#059669] text-white'
                        : 'border border-slate-200 bg-white text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {item.texto}
                  </p>
                </div>
              ))}
            </div>

            {transcripcionParcial && estado === 'escuchando' && (
              <div className="px-4 pb-3 sm:px-6">
                <p className="ml-auto max-w-[85%] rounded-2xl border border-dashed border-emerald-500/60 bg-emerald-50 px-4 py-2 text-sm italic text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                  {transcripcionParcial}
                  <span className="ml-1 animate-pulse" aria-hidden="true">
                    …
                  </span>
                </p>
              </div>
            )}

            {errorVoz && (
              <p
                role="alert"
                className="mx-4 mb-2 rounded-xl border border-[#DC2626]/30 bg-red-50 px-3.5 py-2 text-xs text-[#DC2626] dark:bg-red-950/40 dark:text-red-300"
              >
                {errorVoz}
              </p>
            )}

            <footer className="flex flex-col items-center justify-center gap-2 border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900">
              {soporteReconocimiento ? (
                <button
                  type="button"
                  onClick={iniciarODetenerVoz}
                  disabled={estado === 'pensando'}
                  aria-label={estado === 'escuchando' ? 'Detener micrófono' : 'Iniciar conversación por voz'}
                  className={`inline-flex min-h-[56px] min-w-[220px] items-center justify-center gap-3 rounded-full px-7 py-3.5 text-base font-bold text-white shadow-lg transition-colors disabled:opacity-50 ${
                    estado === 'escuchando'
                      ? 'bg-[#DC2626] hover:bg-red-700'
                      : 'bg-[#059669] hover:bg-[#10B981]'
                  }`}
                >
                  {estado === 'escuchando' ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
                  <span>{estado === 'escuchando' ? 'Detener micrófono' : 'Tocar para hablar'}</span>
                </button>
              ) : (
                <p
                  role="status"
                  className="rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  Tu navegador no soporta reconocimiento de voz. Usa Chrome o Edge actualizados para conversar por voz.
                </p>
              )}
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}
