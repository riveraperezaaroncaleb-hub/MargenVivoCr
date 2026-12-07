import { useState } from 'react';
import { LoaderCircle, MessageCircle, Send, X } from 'lucide-react';

const MAX_CARACTERES = 300;
const MENSAJE_BIENVENIDA = 'Hola, soy el asistente de MargenVivo. ¿Qué quieres saber?';

function getChatUrl() {
  const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
  return `${base}/publico/chat`;
}

export default function AsistenteLanding() {
  const [abierto, setAbierto] = useState(false);
  const [pregunta, setPregunta] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [mensajes, setMensajes] = useState([
    { id: 'welcome', rol: 'asistente', texto: MENSAJE_BIENVENIDA, citas: [] },
  ]);

  const enviar = async (e) => {
    e.preventDefault();
    const texto = pregunta.trim();
    if (!texto || cargando) return;

    if (texto.length > MAX_CARACTERES) {
      setError('Pregunta demasiado larga, máximo 300 caracteres');
      return;
    }

    setError('');
    const idUsuario = `u-${Date.now()}`;
    setMensajes((prev) => [...prev, { id: idUsuario, rol: 'usuario', texto, citas: [] }]);
    setPregunta('');
    setCargando(true);

    try {
      const historialEnvio = mensajes
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({
          role: m.rol === 'usuario' ? 'user' : 'assistant',
          content: m.texto,
        }));

      const resp = await fetch(getChatUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta: texto, historial: historialEnvio }),
      });

      const data = await resp.json().catch(() => ({}));

      if (resp.status === 429) {
        setError('Hiciste muchas preguntas, espera un minuto');
        return;
      }
      if (resp.status === 422) {
        setError('Pregunta demasiado larga, máximo 300 caracteres');
        return;
      }
      if (!resp.ok) {
        setError(data?.error || 'No fue posible conectar con el asistente. Intenta de nuevo.');
        return;
      }

      setMensajes((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          rol: 'asistente',
          texto: data?.respuesta || 'Sin respuesta.',
          citas: Array.isArray(data?.citas) ? data.citas : [],
        },
      ]);
    } catch {
      setError('Error de red al conectar con el asistente. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-5 z-50 flex flex-col items-end gap-3 max-w-[calc(100vw-2rem)]">
      {abierto && (
        <section
          role="dialog"
          aria-label="Asistente público de MargenVivo"
          className="w-[calc(100vw-2rem)] sm:w-[360px] max-w-[360px] rounded-2xl border border-[var(--mv-border,#CBD5E1)] bg-[var(--mv-lienzo,#F8FAFC)] text-[var(--mv-pizarra,#0F172A)] shadow-2xl overflow-hidden dark:bg-[#111827] dark:text-[#F8FAFC] dark:border-slate-700 motion-reduce:transition-none"
        >
          <header className="flex items-center justify-between gap-2 bg-[#0F172A] px-4 py-3 text-[#F8FAFC] border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <MessageCircle className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
              <h2 className="text-xs font-bold uppercase tracking-wide truncate">Asistente MargenVivo</h2>
            </div>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar asistente"
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer motion-reduce:transition-none"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div className="h-72 overflow-y-auto p-3.5 space-y-3">
            {mensajes.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.rol === 'usuario' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    m.rol === 'usuario'
                      ? 'bg-[#059669] text-white'
                      : 'bg-white border border-slate-200 text-[#0F172A] dark:bg-[#1E293B] dark:border-slate-700 dark:text-[#F8FAFC]'
                  }`}
                >
                  <p>{m.texto}</p>
                  {m.citas.length > 0 && (
                    <div className="mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-600 text-[10px] text-[var(--mv-grafito,#475569)] dark:text-slate-300 space-y-0.5">
                      {m.citas.map((c) => (
                        <p key={c.indice}>
                          [{c.indice}] {c.titulo}
                          {c.fuente ? ` (${c.fuente})` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {cargando && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--mv-grafito,#475569)] dark:text-slate-300">
                <LoaderCircle className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none text-[#059669]" />
                <span>Consultando...</span>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mx-3.5 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-[#DC2626] dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={enviar} className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2 bg-white dark:bg-[#0F172A]">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={pregunta}
                onChange={(e) => setPregunta(e.target.value)}
                placeholder="Escribe tu pregunta..."
                aria-label="Escribe tu pregunta para el asistente"
                disabled={cargando}
                className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#059669] dark:border-slate-700 dark:bg-[#1E293B] dark:text-[#F8FAFC]"
              />
              <button
                type="submit"
                disabled={cargando || !pregunta.trim()}
                aria-label="Enviar pregunta"
                className="inline-flex items-center justify-center rounded-lg bg-[#059669] px-3 py-2 text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer motion-reduce:transition-none"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-[var(--mv-grafito,#475569)] dark:text-slate-400">
              <span>Sin registro · Máx. 300 caracteres</span>
              <span className={pregunta.length > MAX_CARACTERES ? 'text-[#DC2626] font-bold' : ''}>
                {pregunta.length}/{MAX_CARACTERES}
              </span>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar asistente de MargenVivo' : 'Abrir asistente de MargenVivo'}
        aria-expanded={abierto}
        className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#059669] text-white shadow-lg hover:bg-[#047857] focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:ring-offset-2 cursor-pointer transition-transform hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        {abierto ? <X className="w-6 h-6" aria-hidden="true" /> : <MessageCircle className="w-6 h-6" aria-hidden="true" />}
      </button>
    </div>
  );
}
