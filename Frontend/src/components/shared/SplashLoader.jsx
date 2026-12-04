import { useEffect, useState } from 'react';
import MargenVivoLogo from './MargenVivoLogo';

const SESSION_KEY = 'mv_splash_seen';

export default function SplashLoader() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(SESSION_KEY);
    } catch {
      return true;
    }
  });
  const [fading, setFading] = useState(false);

  const dismiss = () => {
    setFading(true);
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
    window.setTimeout(() => setVisible(false), 420);
  };

  useEffect(() => {
    if (!visible) return undefined;
    const reduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('a11y-reduce-motion');
    const delay = reduced ? 300 : 1450;
    const timer = window.setTimeout(() => {
      setFading(true);
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignorar si sessionStorage no está disponible
      }
      window.setTimeout(() => setVisible(false), 420);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Cargando MargenVivo"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090E1A] px-6 text-[#F8FAFC] transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute h-28 w-28 rounded-2xl border border-[#10B981]/35 animate-ping"
          style={{ animationDuration: '1.8s' }}
        />
        <span
          aria-hidden="true"
          className="absolute h-24 w-24 rounded-2xl border border-[#38BDF8]/30 bg-[#111827]"
        />
        <div className="relative z-10 rounded-2xl bg-[#111827] p-4 border border-slate-800 shadow-2xl">
          <MargenVivoLogo size={64} showWordmark={false} />
        </div>
      </div>

      <div className="mt-7 text-center">
        <p className="text-2xl font-bold tracking-tight">
          <span className="text-[#F8FAFC]">Margen</span>
          <span className="text-[#10B981]">Vivo</span>
        </p>
        <p className="mt-1.5 text-xs font-medium text-[#94A3B8]">
          Optimizando tu ahorro, márgenes y liquidez PyME...
        </p>
      </div>

      <div className="mt-6 h-1.5 w-52 overflow-hidden rounded-full bg-[#1E293B]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#38BDF8]"
          style={{ animation: 'mv-splash-progress 1.4s ease-out forwards' }}
        />
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="mt-6 text-[11px] font-semibold text-[#94A3B8] hover:text-[#F8FAFC] underline underline-offset-4 cursor-pointer"
      >
        Entrar ahora
      </button>
    </div>
  );
}
