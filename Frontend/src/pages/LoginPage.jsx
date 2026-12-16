import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, LayoutDashboard, ShoppingCart, ShieldCheck, Store } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/useAuth';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../components/shared/MargenVivoLogo';
import ThemeToggle from '../components/shared/ThemeToggle';

const PANELES = [
  { rol: 'Administrador', correo: 'admin@margenvivo.cr', destino: '/dashboard', icon: LayoutDashboard, desc: 'Control total, KPIs y configuración' },
  { rol: 'Colaborador', correo: 'colaborador@margenvivo.cr', destino: '/dashboard', icon: ShoppingCart, desc: 'Ventas, compras, inventario y gastos' },
  { rol: 'Auditor', correo: 'auditor@margenvivo.cr', destino: '/dashboard', icon: ShieldCheck, desc: 'Bitácoras, reportes y cumplimiento' },
  { rol: 'Cliente', correo: 'cliente@margenvivo.cr', destino: '/cliente', icon: Store, desc: 'Catálogo, compras y asistente' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [cargando, setCargando] = useState('');

  const entrarAlPanel = async (panel) => {
    const claveDemo = String(import.meta.env.VITE_DEMO_PASSWORD || '').trim();
    if (!claveDemo) {
      toast.error('Falta VITE_DEMO_PASSWORD en Frontend/.env');
      return;
    }
    setCargando(panel.rol);
    try {
      await login({ email: panel.correo, password: claveDemo });
      navigate(panel.destino);
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        toast.error('Backend no disponible (verifica MySQL y puerto 3000)');
      } else {
        toast.error(err.response?.data?.error || 'No se pudo entrar al panel');
      }
    } finally {
      setCargando('');
    }
  };

  return (
    <main
      id="contenido-principal"
      tabIndex={-1}
      className="relative min-h-screen bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#1E293B] flex items-center justify-center p-4 overflow-hidden"
    >
      <AnimatedOrbsBackground variant="dark" />
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
        <div className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-[#F8FAFC] p-8 text-center">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[var(--mv-emerald-dark)] border border-[var(--mv-border)] mb-5">
            <Building2 className="w-4 h-4 text-[var(--mv-lienzo)]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wide text-[var(--mv-lienzo)] uppercase">Suite Financiera PyME</span>
          </div>
          <div className="flex justify-center mb-4">
            <MargenVivoLogo size={44} showWordmark />
          </div>
          <p className="text-sm text-[var(--mv-lienzo)]">Elige un panel para entrar</p>
        </div>

        <div className="p-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PANELES.map((panel) => {
              const Icon = panel.icon;
              const activo = cargando === panel.rol;
              return (
                <button
                  key={panel.rol}
                  type="button"
                  disabled={Boolean(cargando)}
                  onClick={() => entrarAlPanel(panel)}
                  className="flex items-start gap-4 p-5 rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-[#059669] hover:bg-emerald-50 transition-colors cursor-pointer disabled:opacity-60 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700"
                >
                  <div className="p-2.5 rounded-lg bg-[#059669]/10 text-[#059669] dark:text-[#10B981]">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100">{activo ? 'Entrando...' : panel.rol}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{panel.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-[11px] text-center text-slate-400 dark:text-slate-500">
            Acceso de demostración. Requiere backend y MySQL activos.
          </p>
        </div>
      </div>
    </main>
  );
}
