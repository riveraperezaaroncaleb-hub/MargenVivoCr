import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import HeaderBccrWidget from './HeaderBccrWidget';
import { getBccrHoy } from '../../api/integracionesService';
import { useAuth } from '../../context/AuthContext';

export default function MainLayout() {
  const { user } = useAuth();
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
    fetchTc();
  }, [fetchTc]);

  return (
    <div className="flex min-h-screen bg-[#F1F5F9]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-blue-100 px-6 py-3 flex items-center justify-between gap-4 shadow-2xs">
          <div className="text-sm text-slate-600 flex items-center gap-2">
            <span>Empresa</span>
            <span className="font-semibold text-blue-950">#{user?.id_empresa ?? 1}</span>
            {user?.rol && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                {user.rol}
              </span>
            )}
          </div>
          <HeaderBccrWidget bccr={bccr} loading={loadingTc} onRefresh={fetchTc} />
        </header>

        <main className="p-6 flex-1 overflow-y-auto">
          <Outlet context={{ bccr, refreshBccr: fetchTc }} />
        </main>
      </div>
    </div>
  );
}
