import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import HeaderBccrWidget from './HeaderBccrWidget';
import Footer from './Footer';
import AnimatedOrbsBackground from '../shared/AnimatedOrbsBackground';
import ThemeToggle from '../shared/ThemeToggle';
import { getBccrHoy } from '../../api/integracionesService';
import { useAuth } from '../../context/useAuth';
import { useTheme } from '../../context/ThemeContext';

export default function MainLayout() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [bccr, setBccr] = useState(null);
  const [loadingTc, setLoadingTc] = useState(false);

  const fetchTc = useCallback(async () => {
    setLoadingTc(true);
    try {
      const res = await getBccrHoy();
      setBccr(res);
    } catch {
      setBccr({ compra: 510, venta: 518, fuente: 'FALLBACK' });
    } finally {
      setLoadingTc(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(fetchTc, 0);
    return () => window.clearTimeout(id);
  }, [fetchTc]);

  return (
    <div className="relative flex min-h-screen bg-[#F1F5F9] dark:bg-[#07111F]">
      <AnimatedOrbsBackground variant={isDark ? 'dark' : 'light'} />
      <div className="relative z-10 flex w-full min-h-screen">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="w-full max-w-[1600px] mx-auto bg-white/95 backdrop-blur-xs border-b border-blue-100 px-6 py-3 flex items-center justify-between gap-4 shadow-2xs dark:bg-slate-900/95 dark:border-slate-700">
            <div className="text-sm text-slate-600 flex items-center gap-2 dark:text-slate-300">
              <span>Empresa</span>
              <span className="font-semibold text-blue-950 dark:text-blue-200">#{user?.id_empresa ?? 1}</span>
              {user?.rol && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-800">
                  {user.rol}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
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
