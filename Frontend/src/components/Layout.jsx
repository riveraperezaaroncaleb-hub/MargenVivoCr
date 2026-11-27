import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  AlertTriangle,
  UserCircle,
  LogOut,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['Administrador', 'Colaborador', 'Auditor', 'Cliente'] },
  { to: '/catalogo', label: 'Catálogo y CPP', icon: Package, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/operaciones', label: 'Ventas y Compras', icon: ArrowLeftRight, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/gastos-alertas', label: 'Gastos y Alertas', icon: AlertTriangle, roles: ['Administrador', 'Colaborador', 'Auditor'] },
  { to: '/perfil', label: 'Perfil y Ley 8968', icon: UserCircle, roles: ['Administrador', 'Colaborador', 'Auditor', 'Cliente'] },
];

export default function Layout() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const [tc, setTc] = useState(null);

  useEffect(() => {
    api
      .get('/indicadores/tipo-cambio')
      .then((res) => setTc(res.data))
      .catch(() => setTc(null));
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleNav = NAV_ITEMS.filter((item) => !usuario?.rol || item.roles.includes(usuario.rol));

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside
        style={{
          width: 248,
          backgroundColor: 'var(--mv-navy)',
          color: '#fff',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28, paddingLeft: 8 }}>
            <TrendingUp size={24} color="var(--mv-emerald)" />
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18 }}>
              MargenVivo
            </span>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {visibleNav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 8,
                  textDecoration: 'none',
                  fontSize: 14,
                  fontWeight: 500,
                  color: isActive ? '#fff' : '#CBD5E1',
                  backgroundColor: isActive ? 'var(--mv-emerald-dark)' : 'transparent',
                })}
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn"
          style={{
            backgroundColor: 'rgba(255,255,255,0.08)',
            color: '#F8FAFC',
            justifyContent: 'flex-start',
          }}
        >
          <LogOut size={16} />
          Cerrar sesión
        </button>
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            background: 'var(--mv-surface)',
            borderBottom: '1px solid var(--mv-border)',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ fontSize: 14, color: 'var(--mv-muted)' }}>
            Usuario: <strong style={{ color: 'var(--mv-navy)' }}>{usuario?.nombre_completo}</strong>{' '}
            <span className="badge badge-info" style={{ marginLeft: 6 }}>{usuario?.rol}</span>
          </div>

          <div className="tabular-nums" style={{ fontSize: 13, color: 'var(--mv-navy)', fontWeight: 600 }}>
            {tc ? (
              <>
                T/C BCCR: Compra ₡{Number(tc.tipo_cambio_compra).toFixed(2)} | Venta ₡{Number(tc.tipo_cambio_venta).toFixed(2)}
              </>
            ) : (
              'T/C BCCR: Cargando...'
            )}
          </div>
        </header>

        <main style={{ padding: 24, flex: 1 }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
