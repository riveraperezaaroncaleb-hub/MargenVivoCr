import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ScanFace } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/useAuth';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import FacialLoginModal from '../components/auth/FacialLoginModal';
import MargenVivoLogo from '../components/shared/MargenVivoLogo';
import ThemeToggle from '../components/shared/ThemeToggle';

const ROLES_DEMO = [
  { etiqueta: 'Admin', correo: 'admin@margenvivo.cr' },
  { etiqueta: 'Colaborador', correo: 'colaborador@margenvivo.cr' },
  { etiqueta: 'Auditor', correo: 'auditor@margenvivo.cr' },
  { etiqueta: 'Cliente', correo: 'cliente@margenvivo.cr' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [facialOpen, setFacialOpen] = useState(false);

  const entrar = async (credenciales) => {
    setSubmitting(true);
    try {
      const usuario = await login(credenciales);
      toast.success('Bienvenido a MargenVivo');
      navigate(usuario?.rol === 'Cliente' ? '/cliente' : '/dashboard');
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        toast.error('Backend no disponible (verifica conexión a MySQL y puerto 3000)');
      } else if (err.response.status === 429) {
        toast.error(err.response.data?.error || 'Demasiados intentos fallidos. Espera unos minutos.');
      } else {
        toast.error(err.response.data?.error || 'Correo o contraseña incorrectos, o cuenta sin acceso');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const seleccionarRolDemo = (correoDemo) => {
    setEmail(correoDemo);
    const claveDemo = import.meta.env.VITE_DEMO_PASSWORD;
    if (!claveDemo || submitting) return;
    setPassword(claveDemo);
    entrar({ email: correoDemo, password: claveDemo });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await entrar({ email, password });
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
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
        <div className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-[#F8FAFC] p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[var(--mv-emerald-dark)] border border-[var(--mv-border)] mb-6">
              <Building2 className="w-4 h-4 text-[var(--mv-lienzo)]" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide text-[var(--mv-lienzo)] uppercase">
                Suite Financiera PyME
              </span>
            </div>
            <div className="mb-5">
              <MargenVivoLogo size={42} showWordmark />
            </div>
            <p className="text-sm text-[var(--mv-lienzo)] leading-relaxed">
              Plataforma empresarial para control de márgenes CABYS, inventario por Costo Promedio Ponderado y
              detección temprana de anomalías financieras.
            </p>
          </div>

          <div className="pt-8 border-t border-[var(--mv-border)] text-xs text-[var(--mv-lienzo)] space-y-1">
            <p>Integración BCCR y Ministerio de Hacienda CR</p>
            <p>Cumplimiento Ley N.º 8968</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-8 flex flex-col justify-center space-y-5 bg-white dark:bg-slate-900"
        >
          <div className="flex items-center gap-3">
            <MargenVivoLogo size={38} showWordmark={false} />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Acceso Corporativo</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ingresa con tus credenciales autorizadas
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Acceso rápido por rol (demo)
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ROLES_DEMO.map((rol) => (
                  <button
                    key={rol.correo}
                    type="button"
                    onClick={() => seleccionarRolDemo(rol.correo)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      email === rol.correo
                        ? 'border-[#059669] bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981]'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {rol.etiqueta}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="correo" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Correo electrónico
              </label>
              <input
                id="correo"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@margenvivo.cr"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--mv-sky)] focus:border-[var(--mv-sky)] dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="contrasena" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Contraseña
              </label>
              <input
                id="contrasena"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--mv-sky)] focus:border-[var(--mv-sky)] dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex justify-end">
              <Link
                to="/recuperar-password"
                className="text-xs font-semibold text-[var(--mv-sky)] hover:text-[var(--mv-sky)] dark:text-[var(--mv-lienzo)] dark:hover:text-[var(--mv-lienzo)]"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[var(--mv-emerald-dark)] hover:bg-[var(--mv-emerald-dark)] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 shadow-sm dark:bg-[var(--mv-emerald-dark)] dark:hover:bg-[var(--mv-emerald-dark)]"
          >
            {submitting ? 'Verificando...' : 'Ingresar al Panel'}
          </button>

          <button
            type="button"
            onClick={() => setFacialOpen(true)}
            className="w-full py-2.5 rounded-lg border border-[var(--mv-border)] bg-[var(--mv-surface-soft)] text-[var(--mv-sky)] font-semibold text-sm transition-colors cursor-pointer hover:bg-[var(--mv-surface-soft)] flex items-center justify-center gap-2 dark:bg-slate-800 dark:border-slate-600 dark:text-[var(--mv-lienzo)] dark:hover:bg-slate-700"
          >
            <ScanFace className="w-4 h-4" aria-hidden="true" />
            Iniciar sesión con rostro
          </button>

          <div className="text-center text-xs text-slate-500 dark:text-slate-400">
            ¿No tienes cuenta?{' '}
            <Link to="/register" className="font-semibold text-[var(--mv-sky)] hover:text-[var(--mv-sky)] dark:text-[var(--mv-lienzo)]">
              Solicita acceso
            </Link>
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
            <Link to="/terminos" className="hover:text-[var(--mv-sky)] dark:hover:text-[var(--mv-lienzo)]">
              Términos y condiciones
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/privacidad" className="hover:text-[var(--mv-sky)] dark:hover:text-[var(--mv-lienzo)]">
              Política de privacidad
            </Link>
          </div>
        </form>
      </div>

      <FacialLoginModal
        open={facialOpen}
        onClose={() => setFacialOpen(false)}
        onAuthenticated={(usuario) => navigate(usuario?.rol === 'Cliente' ? '/cliente' : '/dashboard')}
      />
    </main>
  );
}
