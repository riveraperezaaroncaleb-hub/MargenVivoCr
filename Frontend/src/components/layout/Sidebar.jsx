import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  TrendingUp,
  Receipt,
  Users,
  User,
  UserPlus,
  ScrollText,
  Bot,
  ScanFace,
  Store,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import MargenVivoLogo from '../shared/MargenVivoLogo';

const LINKS = [
  { to: '/cliente', label: 'Portal del Cliente', icon: Store, roles: ['Cliente'] },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/inventario', label: 'Inventario CPP', icon: Package, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/compras', label: 'Compras', icon: ShoppingCart, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/ventas', label: 'Ventas', icon: TrendingUp, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/gastos', label: 'Gastos', icon: Receipt, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/contactos', label: 'Contactos', icon: Users, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/agentes-ia', label: 'Agentes IA', icon: Bot, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/reconocimiento-facial', label: 'Reconocimiento Facial', icon: ScanFace, roles: ['Administrador', 'Colaborador'] },
  { to: '/usuarios', label: 'Usuarios', icon: UserPlus, roles: ['Administrador'] },
  { to: '/bitacora', label: 'Bitácora', icon: ScrollText, roles: ['Administrador', 'Auditor'] },
  { to: '/perfil', label: 'Perfil y datos', icon: User, roles: ['Administrador', 'Colaborador', 'Auditor'] },
];

export default function Sidebar({ open = false, onClose = () => {} }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const rolActual = user?.rol || 'Cliente';
  const visibleLinks = LINKS.filter((l) => l.roles.includes(rolActual));

  return (
    <aside
      id="sidebar-nav"
      className={`fixed inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-[#090E1A] to-[#111827] text-[#F8FAFC] flex flex-col justify-between min-h-screen overflow-y-auto p-4 shrink-0 border-r border-slate-800 transition-transform duration-200 md:static md:z-auto md:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar menú"
        className="md:hidden self-end mb-2 p-2 rounded-lg text-[var(--mv-lienzo)] hover:bg-[var(--mv-emerald-dark)]"
      >
        <X className="w-5 h-5" />
      </button>
      <div>
        <div className="px-2 py-3 mb-6 border-b border-[var(--mv-border)]">
          <MargenVivoLogo size={34} showWordmark />
          <span className="text-[11px] text-[var(--mv-lienzo)] block mt-1.5">Enterprise CR</span>
        </div>

        <nav aria-label="Navegación principal" className="space-y-1">
          {visibleLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--mv-emerald-dark)] text-white shadow-sm'
                    : 'text-[var(--mv-lienzo)] hover:bg-[var(--mv-emerald-dark)] hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="pt-4 border-t border-[var(--mv-border)] space-y-3">
        <div className="px-2 py-2 rounded-lg bg-[var(--mv-navy)] border border-[var(--mv-border)]">
          <p className="text-xs font-semibold text-white truncate">{user?.nombre || 'Usuario'}</p>
          <p className="text-[11px] text-[var(--mv-lienzo)] truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[var(--mv-lienzo)] hover:bg-rose-600/20 hover:text-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
