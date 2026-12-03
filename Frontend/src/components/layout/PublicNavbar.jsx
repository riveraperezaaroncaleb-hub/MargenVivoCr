import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import MargenVivoLogo from '../shared/MargenVivoLogo';
import ThemeToggle from '../shared/ThemeToggle';

const NAV_LINKS = [
  { to: '/', label: 'Inicio' },
  { to: '/soluciones', label: 'Soluciones PyME' },
  { to: '/diferencia', label: '¿Qué nos hace diferentes?' },
  { to: '/seguridad', label: 'Seguridad y Ley 8968' },
  { to: '/nosotros', label: 'Empresa e IA' },
];

export default function PublicNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#081529]/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#07111F]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
        <Link to="/" aria-label="MargenVivo Inicio">
          <MargenVivoLogo size={36} showWordmark />
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-emerald-300 font-semibold' : 'text-blue-100/80 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <ThemeToggle className="border-white/20 bg-white/10 text-white hover:bg-white/20" />
          <Link
            to="/register"
            className="rounded-lg border border-blue-400/30 bg-white/5 px-3.5 py-2 text-sm font-semibold text-blue-100 hover:bg-white/10 transition-colors"
          >
            Solicitar acceso
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            Ingresar
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label="Abrir menú de navegación"
          className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav aria-label="Navegación móvil" className="lg:hidden border-t border-white/10 bg-[#0B1F3A] px-5 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-blue-700 text-white' : 'text-blue-100 hover:bg-white/10'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <Link
              to="/register"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg border border-blue-400/30 px-3 py-2 text-center text-sm font-semibold text-blue-100"
            >
              Solicitar acceso
            </Link>
            <Link
              to="/login"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg bg-[#059669] px-3 py-2 text-center text-sm font-semibold text-white"
            >
              Ingresar
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
