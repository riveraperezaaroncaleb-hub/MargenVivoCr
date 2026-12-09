import { useEffect, useState } from 'react';
import { Accessibility, Contrast, RotateCcw, Type, Volume2, VolumeX, PauseCircle, AlignLeft } from 'lucide-react';
import { useAccessibility } from '../../context/useAccessibility';

export default function AccessibilityToolbar() {
  const {
    prefs,
    setFontScale,
    toggleHighContrast,
    toggleReducedMotion,
    toggleReadableSpacing,
    resetPrefs,
  } = useAccessibility();
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSpeakPage = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const mainEl = document.getElementById('contenido-principal');
    const texto = (mainEl?.innerText || document.body.innerText || '').slice(0, 1200);
    if (!texto) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(texto);
    utterance.lang = 'es-CR';
    utterance.rate = 0.98;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <section
          id="panel-accesibilidad"
          role="dialog"
          aria-label="Opciones de accesibilidad"
          className="mb-3 w-76 rounded-2xl bg-white border-2 border-[#059669] shadow-2xl p-4 space-y-3 text-slate-900 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-700">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Accessibility className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
              Accesibilidad (WCAG 2.1)
            </h2>
            <button
              type="button"
              onClick={resetPrefs}
              aria-label="Restablecer opciones de accesibilidad"
              className="text-xs text-[#0284C7] hover:underline inline-flex items-center gap-1 cursor-pointer dark:text-[#38BDF8]"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Restablecer
            </button>
          </div>

          {/* Tamaño de texto */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5" aria-hidden="true" />
              Tamaño de texto
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                [100, 'Normal'],
                [115, 'Grande'],
                [130, 'Extra'],
              ].map(([scale, label]) => (
                <button
                  key={scale}
                  type="button"
                  aria-pressed={prefs.fontScale === scale}
                  onClick={() => setFontScale(scale)}
                  className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    prefs.fontScale === scale
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2">
            <button
              type="button"
              aria-pressed={prefs.highContrast}
              onClick={toggleHighContrast}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                prefs.highContrast
                  ? 'bg-slate-950 text-yellow-300 border-yellow-400'
                  : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Contrast className="w-4 h-4" aria-hidden="true" />
                Alto contraste
              </span>
              <span>{prefs.highContrast ? 'Activo' : 'Inactivo'}</span>
            </button>

            <button
              type="button"
              aria-pressed={prefs.reducedMotion}
              onClick={toggleReducedMotion}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                prefs.reducedMotion
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <PauseCircle className="w-4 h-4" aria-hidden="true" />
                Reducir movimiento
              </span>
              <span>{prefs.reducedMotion ? 'Activo' : 'Inactivo'}</span>
            </button>

            <button
              type="button"
              aria-pressed={prefs.readableSpacing}
              onClick={toggleReadableSpacing}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                prefs.readableSpacing
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <AlignLeft className="w-4 h-4" aria-hidden="true" />
                Lectura espaciada
              </span>
              <span>{prefs.readableSpacing ? 'Activo' : 'Inactivo'}</span>
            </button>

            {'speechSynthesis' in window && (
              <button
                type="button"
                aria-pressed={speaking}
                onClick={handleSpeakPage}
                className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  speaking
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {speaking ? <VolumeX className="w-4 h-4" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
                {speaking ? 'Detener lectura en voz' : 'Leer pantalla en voz alta'}
              </button>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="panel-accesibilidad"
        aria-label="Abrir menú de accesibilidad"
        className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#059669] hover:bg-[#047857] text-white font-semibold text-xs shadow-xl border-2 border-white cursor-pointer"
      >
        <Accessibility className="w-5 h-5" aria-hidden="true" />
        <span className="hidden sm:inline">Accesibilidad</span>
      </button>
    </div>
  );
}
