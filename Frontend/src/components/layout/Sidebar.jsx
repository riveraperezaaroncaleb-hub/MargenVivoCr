import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BellRing,
  Bot,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Cpu,
  Database,
  DollarSign,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderSearch,
  Globe,
  HelpCircle,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  Package,
  Percent,
  Receipt,
  ScanFace,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sliders,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Wallet,
  Webhook,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import MargenVivoLogo from '../shared/MargenVivoLogo';

const LINKS_POR_ROL = [
  // === ADMINISTRADOR (48 opciones independientes y funcionales) ===
  { to: '/dashboard', label: 'Dashboard', seccion: 'Ejecutivo', icon: LayoutDashboard, roles: ['Administrador'] },
  { to: '/kpis', label: 'KPIs Ejecutivos', seccion: 'Ejecutivo', icon: BarChart3, roles: ['Administrador'] },
  { to: '/flujo-caja', label: 'Flujo de Caja', seccion: 'Ejecutivo', icon: Wallet, roles: ['Administrador'] },
  { to: '/simulador-cambiario', label: 'Simulador Cambiario', seccion: 'Ejecutivo', icon: Calculator, roles: ['Administrador'] },
  { to: '/bccr', label: 'Indicadores BCCR', seccion: 'Ejecutivo', icon: DollarSign, roles: ['Administrador'] },
  { to: '/politicas-cabys', label: 'Políticas CABYS', seccion: 'Ejecutivo', icon: Percent, roles: ['Administrador'] },
  { to: '/overrides-cambiarios', label: 'Overrides Cambiarios', seccion: 'Ejecutivo', icon: Sliders, roles: ['Administrador'] },

  { to: '/usuarios', label: 'Usuarios', seccion: 'Usuarios y Empresa', icon: UserPlus, roles: ['Administrador'] },
  { to: '/roles-permisos', label: 'Roles y Permisos', seccion: 'Usuarios y Empresa', icon: KeyRound, roles: ['Administrador'] },
  { to: '/empresa', label: 'Empresa', seccion: 'Usuarios y Empresa', icon: Building2, roles: ['Administrador'] },
  { to: '/sucursales', label: 'Sucursales', seccion: 'Usuarios y Empresa', icon: Globe, roles: ['Administrador'] },
  { to: '/turnos-caja', label: 'Turnos de Caja', seccion: 'Usuarios y Empresa', icon: Clock, roles: ['Administrador'] },
  { to: '/composicion-items', label: 'Composición de Ítems', seccion: 'Usuarios y Empresa', icon: Layers, roles: ['Administrador'] },
  { to: '/webhooks-n8n', label: 'Webhooks y n8n', seccion: 'Usuarios y Empresa', icon: Webhook, roles: ['Administrador'] },
  { to: '/integraciones', label: 'Integraciones API', seccion: 'Usuarios y Empresa', icon: Cpu, roles: ['Administrador'] },

  { to: '/configuracion', label: 'Configuración', seccion: 'Seguridad y Gobernanza', icon: Settings, roles: ['Administrador'] },
  { to: '/bitacora', label: 'Bitácora', seccion: 'Seguridad y Gobernanza', icon: ScrollText, roles: ['Administrador'] },
  { to: '/auditoria-accesos', label: 'Auditoría de Accesos', seccion: 'Seguridad y Gobernanza', icon: ShieldCheck, roles: ['Administrador'] },
  { to: '/historial-ia', label: 'Historial IA', seccion: 'Seguridad y Gobernanza', icon: History, roles: ['Administrador'] },
  { to: '/reportes-automaticos', label: 'Reportes Automáticos', seccion: 'Seguridad y Gobernanza', icon: FileCheck2, roles: ['Administrador'] },
  { to: '/consentimientos', label: 'Consentimientos SHA-256', seccion: 'Seguridad y Gobernanza', icon: ClipboardCheck, roles: ['Administrador'] },
  { to: '/solicitudes-baja', label: 'Solicitudes de Baja', seccion: 'Seguridad y Gobernanza', icon: ShieldAlert, roles: ['Administrador'] },
  { to: '/reconocimiento-facial', label: 'Acceso Facial', seccion: 'Seguridad y Gobernanza', icon: ScanFace, roles: ['Administrador'] },

  { to: '/agentes-ia', label: 'Agentes IA', seccion: 'Inteligencia Artificial', icon: Bot, roles: ['Administrador'] },
  { to: '/ag01-facturas', label: 'Extractor Facturas', seccion: 'Inteligencia Artificial', icon: FileText, roles: ['Administrador'] },
  { to: '/borradores-factura', label: 'Borradores de Factura', seccion: 'Inteligencia Artificial', icon: FileCheck2, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=2', label: 'Asistente RAG (AG-02)', seccion: 'Inteligencia Artificial', icon: MessageSquare, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=3', label: 'Campañas IA (AG-03)', seccion: 'Inteligencia Artificial', icon: Megaphone, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=4', label: 'Clasificador Gastos (AG-04)', seccion: 'Inteligencia Artificial', icon: FileSpreadsheet, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=5', label: 'Talento y Turnos (AG-05)', seccion: 'Inteligencia Artificial', icon: Users, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=6', label: 'Soporte IA (AG-06)', seccion: 'Inteligencia Artificial', icon: HelpCircle, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=7', label: 'Guardián Márgenes (AG-07)', seccion: 'Inteligencia Artificial', icon: Activity, roles: ['Administrador'] },
  { to: '/agentes-ia?agente=8', label: 'Auditor Ley 8968 (AG-08)', seccion: 'Inteligencia Artificial', icon: Shield, roles: ['Administrador'] },
  { to: '/agentes-ia?tipo=automaticos', label: 'Procesos Automáticos', seccion: 'Inteligencia Artificial', icon: Cpu, roles: ['Administrador'] },
  { to: '/memorias-ia', label: 'Memoria IA (BD)', seccion: 'Inteligencia Artificial', icon: Database, roles: ['Administrador'] },
  { to: '/documentos-rag', label: 'Base Documental RAG', seccion: 'Inteligencia Artificial', icon: Database, roles: ['Administrador'] },

  { to: '/admin-ventas', label: 'Ventas Globales', seccion: 'Operación Global', icon: TrendingUp, roles: ['Administrador'] },
  { to: '/admin-compras', label: 'Compras Globales', seccion: 'Operación Global', icon: ShoppingCart, roles: ['Administrador'] },
  { to: '/consulta-hacienda', label: 'Consulta Hacienda', seccion: 'Operación Global', icon: FolderSearch, roles: ['Administrador'] },
  { to: '/admin-inventario', label: 'Inventario Maestro', seccion: 'Operación Global', icon: Package, roles: ['Administrador'] },
  { to: '/stock-bajo', label: 'Stock Bajo Mínimo', seccion: 'Operación Global', icon: ShieldAlert, roles: ['Administrador'] },
  { to: '/valuacion-cpp', label: 'Valuación CPP', seccion: 'Operación Global', icon: Calculator, roles: ['Administrador'] },
  { to: '/admin-gastos', label: 'Gastos Operativos', seccion: 'Operación Global', icon: Receipt, roles: ['Administrador'] },
  { to: '/admin-alertas', label: 'Alertas y Anomalías', seccion: 'Operación Global', icon: BellRing, roles: ['Administrador'] },
  { to: '/alertas-criticas', label: 'Alertas Críticas', seccion: 'Operación Global', icon: Activity, roles: ['Administrador'] },
  { to: '/alertas-resueltas', label: 'Alertas Resueltas', seccion: 'Operación Global', icon: CheckCircle2, roles: ['Administrador'] },
  { to: '/admin-catalogo', label: 'Catálogo Maestro', seccion: 'Operación Global', icon: Store, roles: ['Administrador'] },
  { to: '/admin-contactos', label: 'Contactos y Terceros', seccion: 'Operación Global', icon: Users, roles: ['Administrador'] },
  { to: '/herramientas-admin', label: 'Centro de Opciones', seccion: 'Operación Global', icon: Sparkles, roles: ['Administrador'] },

  // === COLABORADOR (sin configuración ni usuarios) ===
  { to: '/dashboard', label: 'Panel', seccion: 'Inicio', icon: LayoutDashboard, roles: ['Colaborador'] },
  { to: '/ventas', label: 'Ventas', seccion: 'Ventas y Compras', icon: TrendingUp, roles: ['Colaborador'] },
  { to: '/compras', label: 'Compras', seccion: 'Ventas y Compras', icon: ShoppingCart, roles: ['Colaborador'] },
  { to: '/colaborador-hacienda', label: 'Consulta Hacienda', seccion: 'Ventas y Compras', icon: FolderSearch, roles: ['Colaborador'] },
  { to: '/contactos', label: 'Contactos', seccion: 'Ventas y Compras', icon: Users, roles: ['Colaborador'] },
  { to: '/colaborador-reportes', label: 'Reportes Automáticos', seccion: 'Ventas y Compras', icon: FileCheck2, roles: ['Colaborador'] },
  { to: '/colaborador-turnos', label: 'Turnos de Caja', seccion: 'Ventas y Compras', icon: Clock, roles: ['Colaborador'] },

  { to: '/inventario', label: 'Inventario', seccion: 'Inventario y Gastos', icon: Package, roles: ['Colaborador'] },
  { to: '/colaborador-stock-bajo', label: 'Stock Bajo Mínimo', seccion: 'Inventario y Gastos', icon: ShieldAlert, roles: ['Colaborador'] },
  { to: '/colaborador-cpp', label: 'Costo Promedio CPP', seccion: 'Inventario y Gastos', icon: Calculator, roles: ['Colaborador'] },
  { to: '/gastos', label: 'Gastos', seccion: 'Inventario y Gastos', icon: Receipt, roles: ['Colaborador'] },

  { to: '/alertas', label: 'Alertas', seccion: 'Alertas e IA', icon: BellRing, roles: ['Colaborador'] },
  { to: '/colaborador-alertas-criticas', label: 'Alertas Críticas', seccion: 'Alertas e IA', icon: Activity, roles: ['Colaborador'] },
  { to: '/colaborador-alertas-resueltas', label: 'Alertas Resueltas', seccion: 'Alertas e IA', icon: CheckCircle2, roles: ['Colaborador'] },
  { to: '/extractor-facturas', label: 'Extractor Facturas', seccion: 'Alertas e IA', icon: FileText, roles: ['Colaborador'] },
  { to: '/colaborador-borradores', label: 'Borradores Pendientes', seccion: 'Alertas e IA', icon: FileCheck2, roles: ['Colaborador'] },
  { to: '/extractor-facturas?agente=2', label: 'Asistente RAG', seccion: 'Alertas e IA', icon: MessageSquare, roles: ['Colaborador'] },
  { to: '/extractor-facturas?agente=4', label: 'Clasificador Gastos', seccion: 'Alertas e IA', icon: FileSpreadsheet, roles: ['Colaborador'] },
  { to: '/extractor-facturas?agente=6', label: 'Soporte Cliente', seccion: 'Alertas e IA', icon: HelpCircle, roles: ['Colaborador'] },
  { to: '/herramientas-colaborador', label: 'Centro de Opciones', seccion: 'Alertas e IA', icon: Sparkles, roles: ['Colaborador'] },

  // === AUDITOR ===
  { to: '/dashboard', label: 'Panel', seccion: 'Auditoría', icon: LayoutDashboard, roles: ['Auditor'] },

  // === CLIENTE (solo su portal) ===
  { to: '/catalogo', label: 'Catálogo', seccion: 'Mi Portal', icon: Store, roles: ['Cliente'] },
  { to: '/cliente-ofertas', label: 'Ofertas y Disponibles', seccion: 'Mi Portal', icon: Tag, roles: ['Cliente'] },
  { to: '/mis-compras', label: 'Mis compras', seccion: 'Mis Pedidos', icon: ShoppingBag, roles: ['Cliente'] },
  { to: '/cliente-comprobantes', label: 'Comprobantes', seccion: 'Mis Pedidos', icon: FileText, roles: ['Cliente'] },
  { to: '/cliente-reportes', label: 'Reportes Automáticos', seccion: 'Mis Pedidos', icon: FileCheck2, roles: ['Cliente'] },
  { to: '/asistente', label: 'Asistente', seccion: 'Atención IA', icon: MessageSquare, roles: ['Cliente'] },
  { to: '/asistente?agente=6', label: 'Enviar Consulta', seccion: 'Atención IA', icon: HelpCircle, roles: ['Cliente'] },
  { to: '/cliente-documentos', label: 'Políticas y Guías RAG', seccion: 'Atención IA', icon: Database, roles: ['Cliente'] },
  { to: '/cliente', label: 'Portal del Cliente', seccion: 'Mi Portal', icon: Store, roles: ['Cliente'] },
  { to: '/mi-perfil', label: 'Mi perfil', seccion: 'Mi Cuenta', icon: User, roles: ['Cliente'] },
  { to: '/portal-cliente', label: 'Centro de Opciones', seccion: 'Mi Cuenta', icon: Sparkles, roles: ['Cliente'] },
];

export default function Sidebar({ open = false, onClose = () => {} }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [filtroMenu, setFiltroMenu] = useState('');
  const [seccionesColapsadas, setSeccionesColapsadas] = useState(() => new Set());

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const rolActual = user?.rol || 'Cliente';
  const query = filtroMenu.trim().toLowerCase();
  const buscando = query.length > 0;
  const linksRol = LINKS_POR_ROL.filter((l) => l.roles.includes(rolActual));
  const visibleLinks = linksRol.filter(
    (l) =>
      !buscando ||
      l.label.toLowerCase().includes(query) ||
      (l.seccion || '').toLowerCase().includes(query)
  );

  const secciones = Array.from(new Set(linksRol.map((l) => l.seccion || 'General')));

  const toggleSeccion = (sec) => {
    setSeccionesColapsadas((prev) => {
      const next = new Set(prev);
      if (next.has(sec)) next.delete(sec);
      else next.add(sec);
      return next;
    });
  };

  const todasExpandidas = secciones.every((sec) => !seccionesColapsadas.has(sec));
  const alternarTodas = () => {
    setSeccionesColapsadas(todasExpandidas ? new Set(secciones) : new Set());
  };

  return (
    <aside
      id="sidebar-nav"
      className={`fixed inset-y-0 left-0 z-50 w-68 bg-gradient-to-b from-[#090E1A] to-[#111827] text-[#F8FAFC] flex flex-col justify-between min-h-screen overflow-y-auto p-4 shrink-0 border-r border-slate-800 transition-transform duration-200 md:static md:z-auto md:translate-x-0 ${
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
        <div className="px-2 py-3 mb-3 border-b border-[var(--mv-border)]">
          <MargenVivoLogo size={34} showWordmark />
          <span className="text-[11px] text-[var(--mv-lienzo)] block mt-1.5">
            Enterprise CR · {rolActual}
          </span>
        </div>

        <div className="relative mb-3">
          <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={filtroMenu}
            onChange={(e) => setFiltroMenu(e.target.value)}
            placeholder="Filtrar opciones..."
            aria-label="Filtrar opciones del menú"
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/90">
            Opciones ({visibleLinks.length})
          </span>
          <button
            type="button"
            onClick={alternarTodas}
            aria-label={todasExpandidas ? 'Ocultar todas las opciones' : 'Ver todas las opciones'}
            className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${todasExpandidas ? 'rotate-180' : ''}`}
            />
            {todasExpandidas ? 'Ocultar opciones' : 'Ver todas las opciones'}
          </button>
        </div>

        <nav aria-label="Navegación principal" className="space-y-2">
          {secciones.map((sec) => {
            const items = visibleLinks.filter((l) => (l.seccion || 'General') === sec);
            if (buscando && items.length === 0) return null;
            const abierta = buscando || !seccionesColapsadas.has(sec);
            return (
              <div key={sec} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleSeccion(sec)}
                  aria-expanded={abierta}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-emerald-400/90 hover:bg-slate-800/60 cursor-pointer"
                >
                  <span className="truncate">{sec}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-semibold text-slate-400">{items.length}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${abierta ? '' : '-rotate-90'}`}
                    />
                  </span>
                </button>
                {abierta &&
                  items.map(({ to, label, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-[var(--mv-emerald-dark)] text-white shadow-sm'
                            : 'text-[var(--mv-lienzo)] hover:bg-[var(--mv-emerald-dark)] hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </NavLink>
                  ))}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 mt-4 border-t border-slate-700 space-y-3">
        <div className="px-2 py-2 rounded-lg bg-[#1E293B] border border-slate-700">
          <p className="text-xs font-semibold text-[#F8FAFC] truncate">{user?.nombre || 'Usuario'}</p>
          <p className="text-[11px] text-slate-300 truncate">{user?.email}</p>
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
