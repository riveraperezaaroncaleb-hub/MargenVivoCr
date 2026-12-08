import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import HeaderBccrWidget from './HeaderBccrWidget';
import Footer from './Footer';
import AnimatedOrbsBackground from '../shared/AnimatedOrbsBackground';
import LanguageToggle from '../shared/LanguageToggle';
import ThemeToggle from '../shared/ThemeToggle';
import { getBccrHoy } from '../../api/integracionesService';
import { useAuth } from '../../context/useAuth';
import { useLanguage } from '../../context/useLanguage';
import { useTheme } from '../../context/ThemeContext';
import { usePageTranslation } from '../../hooks/usePageTranslation';

export default function MainLayout() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { lang } = useLanguage();
  const layoutRef = useRef(null);
  usePageTranslation(layoutRef, lang);
  const [bccr, setBccr] = useState(null);
  const [loadingTc, setLoadingTc] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const botonMenuRef = useRef(null);

  const fetchTc = useCallback(async () => {
    setLoadingTc(true);
    try {
      const res = await getBccrHoy();
      setBccr(res);
    } catch {
      setBccr({ compra: null, venta: null, fuente: 'SIN_DATOS' });
    } finally {
      setLoadingTc(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(fetchTc, 0);
    return () => window.clearTimeout(id);
  }, [fetchTc]);

  // Menú móvil: cierra con Escape y devuelve el foco al botón de apertura.
  useEffect(() => {
    if (!menuAbierto) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuAbierto(false);
        botonMenuRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuAbierto]);

  return (
    <div ref={layoutRef} className="relative flex min-h-screen bg-[#F8FAFC] dark:bg-[#090E1A] dark:text-[#F8FAFC]">
      <AnimatedOrbsBackground variant={isDark ? 'dark' : 'light'} />
      <div className="relative z-10 flex w-full min-h-screen">
        {menuAbierto && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
            onClick={() => setMenuAbierto(false)}
            aria-hidden="true"
          />
        )}
        <Sidebar open={menuAbierto} onClose={() => setMenuAbierto(false)} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="w-full max-w-[1600px] mx-auto bg-white/95 backdrop-blur-xs border-b border-[var(--mv-border)] px-4 py-3 sm:px-6 flex items-center justify-between gap-4 shadow-2xs dark:bg-slate-900/95 dark:border-slate-700">
            <div className="flex items-center gap-2 min-w-0">
              <button
                ref={botonMenuRef}
                type="button"
                onClick={() => setMenuAbierto(true)}
                aria-label="Abrir menú de navegación"
                aria-expanded={menuAbierto}
                aria-controls="sidebar-nav"
                className="md:hidden p-2 -ml-2 rounded-lg text-[var(--mv-navy)] hover:bg-[var(--mv-surface-soft)] dark:text-[var(--mv-lienzo)] dark:hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>
            <div className="text-sm text-slate-600 flex items-center gap-2 dark:text-slate-300 min-w-0">
              <span>Empresa</span>
              <span className="font-semibold text-[var(--mv-navy)] dark:text-[var(--mv-lienzo)]">#{user?.id_empresa ?? 1}</span>
              {user?.rol && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--mv-surface-soft)] text-[var(--mv-sky)] border border-[var(--mv-border)] dark:bg-[var(--mv-navy)] dark:text-[var(--mv-lienzo)] dark:border-[var(--mv-border)]">
                  {user.rol}
                </span>
              )}
            </div>
            </div>
            <div className="flex items-center gap-3">
              <LanguageToggle />
              <ThemeToggle />
              <HeaderBccrWidget bccr={bccr} loading={loadingTc} onRefresh={fetchTc} />
            </div>
          </header>

          <main id="contenido-principal" tabIndex={-1} className="w-full max-w-[1600px] mx-auto p-6 flex-1 overflow-y-auto">
            <Outlet context={{ bccr, refreshBccr: fetchTc }} />
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
