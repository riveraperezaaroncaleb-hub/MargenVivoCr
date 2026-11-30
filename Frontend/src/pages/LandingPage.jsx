import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  CheckCircle2,
  FileCheck2,
  Landmark,
  LockKeyhole,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Zap,
} from 'lucide-react';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../components/shared/MargenVivoLogo';
import ThemeToggle from '../components/shared/ThemeToggle';
import { useTheme } from '../context/ThemeContext';

const CAPACIDADES = [
  {
    icon: Package,
    title: 'Inventario con CPP',
    text: 'Costo promedio ponderado, entradas, salidas y cobertura de stock por día para saber cuándo reponer.',
  },
  {
    icon: TrendingUp,
    title: 'Márgenes por CABYS',
    text: 'Controla el margen real de cada producto y detecta desvíos frente a la política de tu empresa.',
  },
  {
    icon: ShoppingCart,
    title: 'Compras y ventas',
    text: 'Registra operaciones en CRC o USD con el tipo de cambio del día y trazabilidad por empresa.',
  },
  {
    icon: BellRing,
    title: 'Alertas tempranas',
    text: 'Identifica fuga de gastos, márgenes críticos y productos a punto de agotarse antes de que impacten tu caja.',
  },
  {
    icon: Landmark,
    title: 'Integraciones CR',
    text: 'Tipo de cambio del BCCR y consulta de contribuyentes ante el Ministerio de Hacienda desde el mismo flujo.',
  },
  {
    icon: ShieldCheck,
    title: 'Gobernanza y auditoría',
    text: 'Roles por perfil, bitácoras de acceso y gestión de consentimientos conforme a la Ley N.º 8968.',
  },
];

const PASOS = [
  {
    icon: Building2,
    title: 'Configura tu operación',
    text: 'Registra categorías, productos, sucursales y contactos con su identificación tributaria.',
  },
  {
    icon: Receipt,
    title: 'Registra tu actividad',
    text: 'Carga compras, ventas y gastos; el motor recalcula costos y márgenes automáticamente.',
  },
  {
    icon: BarChart3,
    title: 'Decide con datos',
    text: 'Consulta indicadores, atiende alertas y exporta el contexto que tu equipo necesita.',
  },
];

export default function LandingPage() {
  const { isDark } = useTheme();

  return (
    <main
      id="contenido-principal"
      tabIndex={-1}
      className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#07111F] dark:text-slate-100"
    >
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#081529]/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#07111F]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
          <MargenVivoLogo size={36} showWordmark />
          <nav aria-label="Navegación principal" className="hidden items-center gap-7 md:flex">
            <a
              href="#capacidades"
              className="text-sm font-medium text-blue-100/80 transition-colors hover:text-white dark:text-slate-200 dark:hover:text-white"
            >
              Capacidades
            </a>
            <a
              href="#proceso"
              className="text-sm font-medium text-blue-100/80 transition-colors hover:text-white dark:text-slate-200 dark:hover:text-white"
            >
              Cómo funciona
            </a>
            <a
              href="#seguridad"
              className="text-sm font-medium text-blue-100/80 transition-colors hover:text-white dark:text-slate-200 dark:hover:text-white"
            >
              Confianza
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="border-white/20 bg-white/10 text-white hover:bg-white/20 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100 dark:hover:bg-slate-800" />
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Ingresar
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A]">
        <AnimatedOrbsBackground variant={isDark ? 'dark' : 'light'} />
        <div className="relative z-10 mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-200 dark:border-emerald-400/40 dark:bg-emerald-400/15 dark:text-emerald-100">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              Suite financiera para PyMEs
            </span>
            <h1 className="mt-6 font-bold text-4xl leading-tight text-white sm:text-5xl lg:text-6xl">
              Tu margen, bajo control.
              <span className="block text-[#34D399]">Tus decisiones, en tiempo real.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-blue-100/85 sm:text-lg">
              MargenVivo reúne inventario, costos, compras, ventas y alertas en una sola plataforma pensada para la
              realidad tributaria y financiera de Costa Rica.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition-colors hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Ir al panel
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#capacidades"
                className="inline-flex items-center rounded-lg border border-blue-300/30 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 dark:border-slate-600 dark:bg-slate-900/40 dark:hover:bg-slate-800/60"
              >
                Ver capacidades
              </a>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-6 dark:border-slate-700">
              {[
                ['CPP', 'siempre actualizado'],
                ['CRC / USD', 'tipo de cambio del día'],
                ['Ley 8968', 'gobernanza de datos'],
              ].map(([valor, etiqueta]) => (
                <div key={valor}>
                  <dt className="text-sm font-bold text-white">{valor}</dt>
                  <dd className="mt-0.5 text-xs text-blue-200/75 dark:text-slate-300">{etiqueta}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-2 shadow-2xl backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/40">
              <div className="rounded-xl bg-white p-5 sm:p-6 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-700">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-400">
                      Resumen del día
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">MargenVivo · Panel</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    Operativo
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ['Ventas del mes', '₡ 8.4 M', TrendingUp],
                    ['Margen promedio', '24.8%', BarChart3],
                    ['Stock por reponer', '6 ítems', Package],
                    ['Alertas abiertas', '2', BellRing],
                  ].map(([etiqueta, valor, Icon]) => (
                    <div
                      key={etiqueta}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
                    >
                      <Icon className="h-4 w-4 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                      <p className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">{etiqueta}</p>
                      <p className="tabular-nums text-lg font-bold text-slate-900 dark:text-slate-100">{valor}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Evolución del margen</p>
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      +2.3% este mes
                    </span>
                  </div>
                  <div className="mt-4 flex h-20 items-end gap-2">
                    {[42, 58, 51, 67, 62, 78, 88].map((alto, indice) => (
                      <div
                        key={indice}
                        className="flex-1 rounded-t bg-gradient-to-t from-blue-800 to-emerald-500 dark:from-blue-500 dark:to-emerald-400"
                        style={{ height: `${alto}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="capacidades" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 dark:text-slate-100">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
            Capacidades
          </p>
          <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl dark:text-slate-100">
            Todo lo que tu operación necesita, conectado
          </h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Cada módulo trabaja con la misma información para que costos, márgenes y alertas coincidan en un solo lugar.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAPACIDADES.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600"
            >
              <span className="inline-flex rounded-lg bg-blue-50 p-2.5 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="proceso" className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
            Cómo funciona
          </p>
          <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl dark:text-slate-100">
            De los datos a la decisión en tres pasos
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PASOS.map(({ icon: Icon, title, text }, indice) => (
              <div
                key={title}
                className="relative rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-900"
              >
                <span className="text-5xl font-bold text-blue-100 dark:text-blue-400/30">0{indice + 1}</span>
                <Icon className="-mt-3 h-6 w-6 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="seguridad" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="grid items-center gap-10 rounded-2xl bg-gradient-to-br from-[#0B1F3A] to-[#173B70] p-8 text-white sm:p-12 lg:grid-cols-2 dark:from-[#081529] dark:to-[#1E3A8A]">
          <div>
            <span className="inline-flex rounded-lg bg-white/10 p-3 dark:bg-slate-800/60">
              <LockKeyhole className="h-6 w-6 text-emerald-300" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-3xl font-bold">Información protegida y bajo tu control</h2>
            <p className="mt-4 text-sm leading-relaxed text-blue-100/85">
              El acceso se organiza por empresa y por rol. Cada ingreso y cada cambio sensible quedan registrados para
              que sepas quién hizo qué y cuándo.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-blue-100/90">
              {[
                'Acceso corporativo con credenciales autorizadas',
                'Permisos por Administrador, Colaborador, Auditor y Cliente',
                'Consentimientos y solicitudes de baja de datos',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [FileCheck2, 'Trazabilidad', 'Bitácoras de acceso y operación'],
              [Landmark, 'Datos oficiales', 'BCCR y Hacienda CR'],
              [ShieldCheck, 'Ley N.º 8968', 'Protección de datos personales'],
              [Building2, 'Multisucursal', 'Una vista por empresa'],
            ].map(([Icon, titulo, detalle]) => (
              <div
                key={titulo}
                className="rounded-xl border border-white/15 bg-white/5 p-5 dark:border-slate-700 dark:bg-slate-900/60"
              >
                <Icon className="h-5 w-5 text-emerald-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold">{titulo}</p>
                <p className="mt-1 text-xs text-blue-100/70">{detalle}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl bg-gradient-to-r from-emerald-700 to-blue-800 px-8 py-12 text-center text-white sm:px-12 dark:from-emerald-800 dark:to-blue-950">
          <h2 className="text-3xl font-bold">Empieza a ver tu negocio con claridad</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-blue-100/90">
            Ingresa con tu cuenta corporativa y consulta márgenes, inventario y alertas en tiempo real.
          </p>
          <Link
            to="/login"
            className="mt-7 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-blue-900 transition-colors hover:bg-blue-50 dark:bg-slate-100 dark:text-blue-950 dark:hover:bg-white"
          >
            Iniciar sesión
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#07111F]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <MargenVivoLogo size={30} showWordmark darkText={!isDark} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            © {new Date().getFullYear()} MargenVivo · Costa Rica
          </p>
        </div>
      </footer>
    </main>
  );
}
