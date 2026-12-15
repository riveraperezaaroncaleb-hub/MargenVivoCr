import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';

const MAX_CHARS = 400;
const MENSAJE_INICIAL = 'Hola, soy Sofía, tu asistente de MargenVivo. ¿Qué quieres saber?';
const PREGUNTAS_RAPIDAS = [
  '¿Cómo me ayuda MargenVivo?',
  '¿Cómo descargo la APK o App?',
  '¿Qué hace con BCCR y Hacienda?',
];

function obtenerReconocimientoVoz() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function AvatarSofia({ estado, size = 'md' }) {
  const esGrande = size === 'lg';
  const dim = esGrande ? 'h-12 w-12' : 'h-9 w-9';

  const anilloClase =
    estado === 'escuchando'
      ? 'ring-2 ring-[#10B981] motion-safe:animate-ping'
      : estado === 'hablando'
        ? 'ring-2 ring-[#10B981] motion-safe:animate-pulse'
        : estado === 'pensando'
          ? 'ring-2 ring-[#D97706] motion-safe:animate-pulse'
          : 'ring-1 ring-[#10B981]/50';

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-[#0F172A] ${dim}`}>
      {estado !== 'reposo' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full ${anilloClase}`}
        />
      )}
      <svg
        viewBox="0 0 64 64"
        className="relative z-10 h-[86%] w-[86%]"
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="30" fill="#0F172A" />
        {/* Cabello estilizado */}
        <path
          d="M16 30c0-10 7-17 16-17s16 7 16 17v10c-2-3-5-5-8-5H24c-3 0-6 2-8 5V30z"
          fill="#059669"
        />
        {/* Rostro */}
        <circle cx="32" cy="33" r="12" fill="#FDE68A" />
        {/* Flequillo */}
        <path d="M20 29c3-5 8-7 12-7s9 2 12 7c-4-2-8-3-12-3s-8 1-12 3z" fill="#047857" />
        {/* Ojos */}
        <circle cx="27.5" cy="32.5" r="1.7" fill="#0F172A" />
        <circle cx="36.5" cy="32.5" r="1.7" fill="#0F172A" />
        {/* Boca según estado */}
        {estado === 'hablando' ? (
          <ellipse cx="32" cy="39" rx="3.2" ry="2.4" fill="#059669">
            <animate
              attributeName="ry"
              values="1.2;3.1;1.5;2.8;1.2"
              dur="0.45s"
              repeatCount="indefinite"
            />
          </ellipse>
        ) : estado === 'escuchando' ? (
          <circle cx="32" cy="39" r="2.1" fill="#0284C7" />
        ) : (
          <path
            d="M28 38.5c1.3 1.7 6.7 1.7 8 0"
            stroke="#0F172A"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </svg>
    </div>
  );
}

export default function AsistenteLanding() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState([{ rol: 'asistente', texto: MENSAJE_INICIAL, citas: [] }]);
  const [entrada, setEntrada] = useState('');
  const [cargando, setCargando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [vozActiva, setVozActiva] = useState(true);
  const [error, setError] = useState('');

  const reconocimientoRef = useRef(null);
  const listaRef = useRef(null);
  const soporteVoz = useMemo(() => Boolean(obtenerReconocimientoVoz()), []);

  const estadoAvatar = escuchando ? 'escuchando' : cargando ? 'pensando' : hablando ? 'hablando' : 'reposo';

  useEffect(() => {
    if (listaRef.current) {
      listaRef.current.scrollTop = listaRef.current.scrollHeight;
    }
  }, [mensajes, cargando, abierto]);

  useEffect(() => {
    return () => {
      if (reconocimientoRef.current) {
        try {
          reconocimientoRef.current.stop();
        } catch {
          // noop
        }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const hablarTexto = (texto) => {
    if (!vozActiva || typeof window === 'undefined' || !window.speechSynthesis || !texto) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(texto);
      const voces = window.speechSynthesis.getVoices?.() || [];
      const vozEs =
        voces.find((v) => v.lang?.toLowerCase().startsWith('es') && /female|sabina|helena|paulina|google/i.test(v.name)) ||
        voces.find((v) => v.lang?.toLowerCase().startsWith('es'));
      if (vozEs) utterance.voice = vozEs;
      utterance.lang = vozEs?.lang || 'es-CR';
      utterance.rate = 1.03;
      utterance.pitch = 1.05;
      utterance.onstart = () => setHablando(true);
      utterance.onend = () => setHablando(false);
      utterance.onerror = () => setHablando(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setHablando(false);
    }
  };

  const enviarPregunta = async (textoOverride) => {
    const pregunta = (typeof textoOverride === 'string' ? textoOverride : entrada).trim();
    if (!pregunta || cargando) return;
    if (pregunta.length > MAX_CHARS) {
      setError(`Pregunta demasiado larga, máximo ${MAX_CHARS} caracteres.`);
      return;
    }

    setError('');
    if (typeof textoOverride !== 'string') setEntrada('');

    const historialPrevio = mensajes.slice(-6);
    setMensajes((prev) => [...prev, { rol: 'usuario', texto: pregunta, citas: [] }]);
    setCargando(true);

    try {
      const { data } = await axiosClient.post('/publico/chat', {
        pregunta,
        historial: historialPrevio,
      });

      const respuesta = data?.respuesta || 'No recibí respuesta en este momento.';
      const citas = Array.isArray(data?.citas) ? data.citas : [];
      setMensajes((prev) => [...prev, { rol: 'asistente', texto: respuesta, citas }]);
      hablarTexto(respuesta);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) {
        setError('Hiciste muchas preguntas, espera un minuto.');
      } else if (status === 422) {
        setError(`Pregunta demasiado larga, máximo ${MAX_CHARS} caracteres.`);
      } else if (status === 503) {
        setError('Sofía no está disponible porque falta configurar la clave de IA.');
      } else {
        setError('No se pudo conectar con Sofía. Revisa tu conexión e intenta de nuevo.');
      }
    } finally {
      setCargando(false);
    }
  };

  const toggleMicrofono = () => {
    const SpeechRec = obtenerReconocimientoVoz();
    if (!SpeechRec) return;

    if (escuchando && reconocimientoRef.current) {
      reconocimientoRef.current.stop();
      setEscuchando(false);
      return;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setHablando(false);
    }

    setError('');
    const rec = new SpeechRec();
    rec.lang = 'es-CR';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    reconocimientoRef.current = rec;

    let ultimoTexto = '';
    rec.onstart = () => setEscuchando(true);
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      ultimoTexto = transcript.slice(0, MAX_CHARS);
      setEntrada(ultimoTexto);
    };
    rec.onerror = () => {
      setEscuchando(false);
      setError('No pude escuchar el micrófono. Verifica los permisos o escribe tu pregunta.');
    };
    rec.onend = () => {
      setEscuchando(false);
      if (ultimoTexto.trim()) {
        enviarPregunta(ultimoTexto.trim());
      }
    };

    rec.start();
  };

  const toggleVoz = () => {
    const siguiente = !vozActiva;
    setVozActiva(siguiente);
    if (!siguiente && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setHablando(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-20 z-50 flex flex-col items-end sm:right-6 sm:bottom-20">
      {abierto && (
        <section
          aria-label="Chat con Sofía, asistente de MargenVivo"
          className="mb-3 flex max-h-[calc(100vh-7.5rem)] w-[calc(100vw-2rem)] max-w-[360px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-2xl dark:border-slate-700 dark:bg-[#0F172A]"
        >
          <header className="flex items-center justify-between gap-3 bg-[#0F172A] px-4 py-3 text-[#F8FAFC]">
            <div className="flex items-center gap-3">
              <AvatarSofia estado={estadoAvatar} size="lg" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold">Sofía</h2>
                  <Sparkles className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                </div>
                <p className="text-[11px] text-slate-300">
                  {escuchando
                    ? 'Escuchando tu voz...'
                    : cargando
                      ? 'Pensando respuesta...'
                      : hablando
                        ? 'Hablando...'
                        : 'Asistente IA · MargenVivo'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleVoz}
                aria-label={vozActiva ? 'Silenciar voz de Sofía' : 'Activar voz de Sofía'}
                title={vozActiva ? 'Silenciar voz' : 'Activar voz'}
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                {vozActiva ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar chat con Sofía"
                className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {hablando && (
            <div
              aria-hidden="true"
              className="flex items-center justify-center gap-1 bg-emerald-950/20 py-1.5 dark:bg-emerald-950/50"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className="h-2.5 w-1 rounded-full bg-[#10B981] motion-safe:animate-pulse"
                  style={{ animationDelay: `${n * 90}ms` }}
                />
              ))}
              <span className="ml-2 text-[11px] font-medium text-[#059669] dark:text-[#10B981]">
                Sofía está respondiendo
              </span>
            </div>
          )}

          <div ref={listaRef} className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {mensajes.map((m, idx) => (
              <div
                key={`${m.rol}-${idx}`}
                className={`flex flex-col ${m.rol === 'usuario' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.rol === 'usuario'
                      ? 'bg-[#059669] text-white'
                      : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.texto}
                </div>
                {m.citas?.length > 0 && (
                  <p className="mt-1 px-1 text-[10px] text-[#475569] dark:text-slate-400">
                    {m.citas.map((cita, cIdx) => `[${cIdx + 1}] ${cita}`).join(' · ')}
                  </p>
                )}
              </div>
            ))}

            {cargando && (
              <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-300">
                <span className="inline-block h-2 w-2 rounded-full bg-[#10B981] motion-safe:animate-bounce" />
                Sofía está escribiendo...
              </div>
            )}

            {mensajes.length === 1 && !cargando && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PREGUNTAS_RAPIDAS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => enviarPregunta(sug)}
                    className="rounded-full border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-[#059669] transition-colors hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-[#10B981] dark:hover:bg-emerald-950/70"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mx-3 mb-2 rounded-lg border border-[#DC2626]/30 bg-red-50 px-3 py-2 text-xs text-[#DC2626] dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviarPregunta();
            }}
            className="border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              {soporteVoz && (
                <button
                  type="button"
                  onClick={toggleMicrofono}
                  disabled={cargando}
                  aria-label={escuchando ? 'Detener micrófono' : 'Hablar con Sofía por micrófono'}
                  title={escuchando ? 'Detener grabación' : 'Hablar por micrófono'}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    escuchando
                      ? 'bg-[#DC2626] text-white motion-safe:animate-pulse'
                      : 'bg-slate-100 text-[#0F172A] hover:bg-emerald-50 hover:text-[#059669] dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {escuchando ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <input
                type="text"
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                maxLength={MAX_CHARS + 50}
                placeholder="Pregúntale o háblale a Sofía..."
                aria-label="Escribe tu pregunta para Sofía"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 focus:border-[#059669] focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />

              <button
                type="submit"
                disabled={!entrada.trim() || cargando}
                aria-label="Enviar pregunta a Sofía"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#059669] text-white transition-colors hover:bg-[#10B981] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#475569] dark:text-slate-400">
              <span>{soporteVoz ? 'Pulsa el micrófono para hablarle' : 'Escribe tu consulta'}</span>
              <span className={entrada.length > MAX_CHARS ? 'font-bold text-[#DC2626]' : ''}>
                {entrada.length}/{MAX_CHARS}
              </span>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        aria-label={abierto ? 'Cerrar asistente Sofía' : 'Hablar con Sofía, asistente de MargenVivo'}
        className="inline-flex items-center gap-2.5 rounded-full bg-[#059669] py-2 pr-4 pl-2 text-sm font-semibold text-white shadow-xl shadow-emerald-950/30 transition-transform hover:scale-[1.02] hover:bg-[#10B981] motion-reduce:hover:scale-100"
      >
        <AvatarSofia estado={abierto ? estadoAvatar : 'reposo'} size="sm" />
        <span>Habla con Sofía</span>
      </button>
    </div>
  );
}
