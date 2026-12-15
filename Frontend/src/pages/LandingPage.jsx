import { Link } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Landmark,
  LockKeyhole,
  MonitorSmartphone,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Zap,
} from 'lucide-react';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import InteractiveLogoCube from '../components/shared/InteractiveLogoCube';
import ScrollBillsShowcase from '../components/shared/ScrollBillsShowcase';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/useLanguage';

import { usePageTranslation } from '../hooks/usePageTranslation';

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

const AsistenteLanding = lazy(() => import('../components/shared/AsistenteLanding'));

const APK_DOWNLOAD_URL =
  'https://github.com/riveraperezaaroncaleb-hub/MargenVivoCr/releases/latest/download/MargenVivo.apk';
const RELEASES_URL = 'https://github.com/riveraperezaaroncaleb-hub/MargenVivoCr/releases';

export default function LandingPage() {
  const { isDark } = useTheme();
  const { lang } = useLanguage();
  const mainRef = useRef(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [appInstalada, setAppInstalada] = useState(false);
  const [mostrarGuiaApp, setMostrarGuiaApp] = useState(false);
  usePageTranslation(mainRef, lang);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setAppInstalada(true);
      setMostrarGuiaApp(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstalarApp = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setAppInstalada(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setMostrarGuiaApp((prev) => !prev);
  };

  return (
    <main
      ref={mainRef}
      id="contenido-principal"
      tabIndex={-1}
      className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#090E1A] dark:text-[#F8FAFC]"
    >
      <PublicNavbar showLanguageToggle />

      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#090E1A] via-[#111827] to-[#1E293B]">
        <AnimatedOrbsBackground variant={isDark ? 'dark' : 'light'} />
        <div className="relative z-10 mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#38BDF8]">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              Suite financiera para PyMEs
            </span>
            <h1 className="mt-6 font-bold text-4xl leading-tight text-[#F8FAFC] sm:text-5xl lg:text-6xl">
              Tu margen, bajo control.
              <span className="block text-[#10B981]">Tus decisiones, en tiempo real.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              MargenVivo ayuda a tu empresa a <strong className="text-[#F8FAFC]">ahorrar dinero cada mes</strong>{' '}
              detectando fugas operativas, controlando compras en CRC/USD con tipo de cambio BCCR en vivo y protegiendo
              tu margen real antes de que pierdas rentabilidad.
            </p>
            <div className="mt-6 grid max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                { titulo: 'Menos fugas', detalle: 'Detecta gastos fuera de presupuesto' },
                { titulo: 'Compra inteligente', detalle: 'CPP real y tipo de cambio BCCR' },
                { titulo: 'Cero merma oculta', detalle: 'Alertas tempranas de margen y stock' },
              ].map((item) => (
                <div
                  key={item.titulo}
                  className="rounded-xl border border-slate-800 bg-[#111827]/85 px-3.5 py-2.5 backdrop-blur-xs"
                >
                  <p className="text-xs font-bold text-[#10B981]">{item.titulo}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">{item.detalle}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-[#090E1A] shadow-lg shadow-emerald-950/40 transition-colors hover:bg-emerald-400"
              >
                Ir al panel
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#capacidades"
                className="inline-flex items-center rounded-lg border border-slate-700 bg-[#1E293B] px-6 py-3 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-slate-700"
              >
                Ver capacidades
              </a>
              <a
                href="#descargar"
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-6 py-3 text-sm font-semibold text-[#10B981] transition-colors hover:bg-emerald-500/20"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Descargar App / APK
              </a>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-slate-800 pt-6">
              {[
                ['CPP', 'siempre actualizado'],
                ['CRC / USD', 'tipo de cambio del día'],
                ['Ley 8968', 'gobernanza de datos'],
              ].map(([valor, etiqueta]) => (
                <div key={valor}>
                  <dt className="text-sm font-bold text-[#F8FAFC]">{valor}</dt>
                  <dd className="mt-0.5 text-xs text-[#94A3B8]">{etiqueta}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative flex flex-col items-center justify-center p-2">
            <InteractiveLogoCube size={235} />
          </div>
        </div>
      </section>

      <ScrollBillsShowcase />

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
              <span className="inline-flex rounded-lg bg-[#F8FAFC] p-2.5 text-[#0F172A] dark:bg-[#0F172A] dark:text-slate-200">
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
                <span className="text-5xl font-bold text-slate-200 dark:text-[#38BDF8]/30">0{indice + 1}</span>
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
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              El acceso se organiza por empresa y por rol. Cada ingreso y cada cambio sensible quedan registrados para
              que sepas quién hizo qué y cuándo.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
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
                <p className="mt-1 text-xs text-slate-300">{detalle}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="descargar" className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
            Descarga móvil y escritorio
          </p>
          <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl dark:text-slate-100">
            Lleva MargenVivo como APK o como App
          </h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Instala la aplicación nativa en Android mediante APK o agrégala como aplicación web (PWA) en tu teléfono o
            computadora.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
              <span className="inline-flex rounded-xl bg-emerald-50 p-3 text-[#059669] dark:bg-emerald-950/60 dark:text-[#10B981]">
                <Smartphone className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">Descargar como APK</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Paquete oficial de Android compilado con Capacitor y conectado directo a la plataforma en producción.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
                  Compatible con Android y acceso por cámara para login facial
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
                  Descarga directa desde GitHub Releases
                </li>
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                download="MargenVivo.apk"
                className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#10B981]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Descargar APK (.apk)
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 underline-offset-4 hover:underline dark:text-slate-300"
              >
                Ver versiones
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
              <span className="inline-flex rounded-xl bg-sky-50 p-3 text-[#0284C7] dark:bg-sky-950/60 dark:text-sky-300">
                <MonitorSmartphone className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">Descargar como App</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Instala MargenVivo como aplicación independiente (PWA) en Android, iPhone, Windows o macOS sin ocupar
                espacio adicional.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                  Ícono directo en pantalla de inicio o escritorio
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                  Actualizaciones automáticas al abrir la aplicación
                </li>
              </ul>
            </div>

            <div className="mt-6">
              {appInstalada ? (
                <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-[#059669] dark:text-[#10B981]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  App instalada en este dispositivo
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleInstalarApp}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-[#0F172A] dark:hover:bg-white"
                >
                  <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
                  {deferredPrompt ? 'Instalar como App ahora' : 'Instalar como App'}
                </button>
              )}

              {mostrarGuiaApp && !appInstalada && (
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  En <strong>Chrome o Edge</strong>, toca el menú o el ícono de instalar en la barra de direcciones y
                  elige <strong>Instalar MargenVivo</strong>. En <strong>iPhone/iPad (Safari)</strong>, pulsa{' '}
                  <strong>Compartir</strong> y selecciona <strong>Agregar a pantalla de inicio</strong>.
                </p>
              )}
            </div>
          </article>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl bg-gradient-to-r from-[#059669] to-[#0F172A] px-8 py-12 text-center text-white sm:px-12 dark:from-[#059669] dark:to-[#0F172A]">
          <h2 className="text-3xl font-bold">Empieza a ver tu negocio con claridad</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            Ingresa con tu cuenta corporativa y consulta márgenes, inventario y alertas en tiempo real.
          </p>
          <Link
            to="/login"
            className="mt-7 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-[#0F172A] transition-colors hover:bg-slate-100 dark:bg-slate-100 dark:text-[#0F172A] dark:hover:bg-white"
          >
            Iniciar sesión
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <Footer />
      <Suspense fallback={null}>
        <AsistenteLanding />
      </Suspense>
    </main>
  );
}
