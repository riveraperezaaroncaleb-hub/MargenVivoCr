import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Layers, PackageCheck, Receipt, Store, Workflow } from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';

const SOLUCIONES = [
  {
    icon: Store,
    titulo: 'Comercio Minorista y Puntos de Venta',
    descripcion: 'Turnos de caja por sucursal, control de descuentos máximos y visibilidad instantánea de margen por ticket.',
  },
  {
    icon: PackageCheck,
    titulo: 'Importadores y Distribuidoras B2B',
    descripcion: 'Compras en USD convertidas al tipo de cambio BCCR, actualización automática del CPP y alertas de stock crítico.',
  },
  {
    icon: Layers,
    titulo: 'Producción, Talleres y Gastronomía',
    descripcion: 'Catálogo híbrido con composición de recetas e insumos (`composicion_items`) para costear productos compuestos.',
  },
  {
    icon: Receipt,
    titulo: 'Control Presupuestario y Gastos',
    descripcion: 'Categorías operativas con presupuesto mensual y detección automática de fugas cuando se supera el umbral.',
  },
  {
    icon: Building2,
    titulo: 'Gestión Multiempresa y Multisucursal',
    descripcion: 'Aislamiento estricto por empresa, roles granulares (Administrador, Colaborador, Auditor, Cliente) y bitácoras.',
  },
  {
    icon: Workflow,
    titulo: 'Automatización con n8n e IA',
    descripcion: 'Ingesta automática de facturas por correo, resumen diario BCCR a las 07:30 AM y ciclo trazable Ley N.º 8968.',
  },
];

export default function SolucionesPage() {
  return (
    <div className="relative min-h-screen bg-[#F1F5F9] flex flex-col dark:bg-[#07111F]">
      <AnimatedOrbsBackground variant="light" />
      <PublicNavbar />

      <main id="contenido-principal" tabIndex={-1} className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-5 py-12 sm:px-8 space-y-10">
        <section className="rounded-2xl bg-gradient-to-r from-[#0B1F3A] to-[#1D4ED8] text-white p-8 sm:p-12 shadow-lg">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Soluciones Integrales para PyMEs</h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-slate-300">
            Módulos diseñados para adaptarse a comercios, distribuidoras, servicios y manufactura ligera en Costa Rica.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SOLUCIONES.map(({ icon: Icon, titulo, descripcion }) => (
            <article key={titulo} className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
              <div className="inline-flex p-2.5 rounded-lg bg-[#F8FAFC] text-[#0284C7] dark:bg-[#0F172A] dark:text-[#38BDF8]">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[#0F172A] dark:text-slate-100">{titulo}</h2>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed dark:text-slate-300">{descripcion}</p>
            </article>
          ))}
        </section>

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
          >
            Ingresar al Panel
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
