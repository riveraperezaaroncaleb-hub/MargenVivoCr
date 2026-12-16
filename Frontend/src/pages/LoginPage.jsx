import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Lock, LogIn, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/useAuth';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../components/shared/MargenVivoLogo';
import ThemeToggle from '../components/shared/ThemeToggle';

const ALIAS_USUARIOS = {
  admin: 'admin@margenvivo.cr',
  administrador: 'admin@margenvivo.cr',
  colaborador: 'colaborador@margenvivo.cr',
  auditor: 'auditor@margenvivo.cr',
  cliente: 'cliente@margenvivo.cr',
};

function resolverCorreo(usuario) {
  const valor = usuario.trim().toLowerCase();
  if (ALIAS_USUARIOS[valor]) return ALIAS_USUARIOS[valor];
  return valor;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  const enviarCredenciales = async (event) => {
    event.preventDefault();

    const entrada = usuario.trim().toLowerCase();
    const clave = password.trim();
    if (!entrada || !clave) {
      toast.error('Ingresa tu usuario y contraseña');
      return;
    }

    if (!resolverCorreo(entrada).includes('@')) {
      toast.error('Usuario o contraseña incorrectos');
      return;
    }

    setCargando(true);
    try {
      const sesion = await login({ email: resolverCorreo(entrada), password: clave });
      navigate(sesion?.rol === 'Cliente' ? '/cliente' : '/dashboard');
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        toast.error('Backend no disponible. Intenta nuevamente en unos segundos.');
      } else if (err.response.status === 401) {
        toast.error('Usuario o contraseña incorrectos');
      } else {
        toast.error(err.response?.data?.error || 'No se pudo iniciar sesión');
      }
    } finally {
      setCargando(false);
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
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
        <div className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-[#F8FAFC] p-8 text-center">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[var(--mv-emerald-dark)] border border-[var(--mv-border)] mb-5">
            <Building2 className="w-4 h-4 text-[var(--mv-lienzo)]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wide text-[var(--mv-lienzo)] uppercase">Suite Financiera PyME</span>
          </div>
          <div className="flex justify-center mb-4">
            <MargenVivoLogo size={44} showWordmark />
          </div>
          <p className="text-sm text-[var(--mv-lienzo)]">Ingresa con tu usuario y contraseña</p>
        </div>

        <form onSubmit={enviarCredenciales} className="p-8 space-y-5">
          <div>
            <label htmlFor="usuario" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Usuario o correo
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="usuario"
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={usuario}
                onChange={(event) => setUsuario(event.target.value)}
                placeholder="admin"
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contrasena" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="contrasena"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#059669] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {cargando ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </main>
  );
}
