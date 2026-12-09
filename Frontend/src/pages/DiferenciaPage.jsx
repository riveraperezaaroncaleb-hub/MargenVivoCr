import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Cpu, Landmark, ShieldCheck, TrendingUp, XCircle } from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';

const COMPARATIVA = [
  {
    criterio: 'Control de costos e inventario',
    tradicional: 'Costo estático manual o promedio en Excel propenso a errores.',
    margenvivo: 'Costo Promedio Ponderado (CPP) automático en cada compra con historial auditado.',
  },
  {
    criterio: 'Operación bimoneda (CRC / USD)',
    tradicional: 'Tipo de cambio digitado a mano; márgenes distorsionados cuando sube el dólar.',
    margenvivo: 'Sincronización con BCCR (compra/venta) y fallback seguro + overrides con hash SHA-256.',
  },
  {
    criterio: 'Validación fiscal en Costa Rica',
    tradicional: 'Registro manual de clientes/proveedores sin verificar estado tributario.',
    margenvivo: 'Consulta en vivo al Ministerio de Hacienda CR (ATV) y políticas por código CABYS.',
  },
  {
    criterio: 'Alertas tempranas y fugas',
    tradicional: 'Te enteras de pérdidas o quiebres de stock hasta el cierre de mes.',
    margenvivo: 'Alertas automáticas de MARGEN, RUNWAY (< 7 días) y FUGA presupuestaria en tiempo real.',
  },
  {
    criterio: 'Inteligencia Artificial y Privacidad',
    tradicional: 'Sin IA o prompts abiertos que exponen datos de clientes y cuentas IBAN.',
    margenvivo: '8 Agentes IA especializados con sanitización PII previa y cumplimiento Ley N.º 8968.',
  },
  {
    criterio: 'Simulación de decisiones de capital',
    tradicional: 'No proyecta el impacto de descuentos o alzas cambiarias.',
    margenvivo: 'Simulador What-If en tiempo real sobre capital operativo, margen y tesorería PyME.',
  },
];

const PILARES = [
  {
    icon: TrendingUp,
    titulo: 'Rentabilidad real, no solo facturación',
    texto: 'Otros sistemas solo suman ventas; MargenVivo cruza CPP, descuentos, gastos y tipo de cambio para mostrar tu margen neto real.',
  },
  {
    icon: Landmark,
    titulo: 'Diseñado nativamente para Costa Rica',
    texto: 'BCCR, Ministerio de Hacienda, códigos CABYS, cédula física/jurídica y retención contable DGT de 5 años.',
  },
  {
    icon: Cpu,
    titulo: 'IA auditada y automatización n8n',
    texto: 'Cada agente registra tokens, proveedor y entrada sanitizada en bitácora sin exponer secretos ni datos sensibles.',
  },
  {
    icon: ShieldCheck,
    titulo: 'Gobernanza Ley N.º 8968 integrada',
    texto: 'Consentimientos con SHA-256, aprobación administrativa de cuentas, RBAC estricto y anonimización verificada.',
  },
];

export default function DiferenciaPage() {
  return (
    <div className="relative min-h-screen bg-[#F1F5F9] flex flex-col dark:bg-[#07111F]">
      <AnimatedOrbsBackground variant="light" />
      <PublicNavbar />

      <main id="contenido-principal" tabIndex={-1} className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-5 py-12 sm:px-8 space-y-12">
        <section className="rounded-2xl bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] text-white p-8 sm:p-12 shadow-lg">
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-xs font-semibold text-emerald-200 uppercase mb-4">
            Ventaja Competitiva
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            ¿Qué nos hace diferentes al resto de sistemas PyME?
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-slate-300 leading-relaxed">
            La mayoría de los sistemas PyME funcionan como simples cajas registradoras o bitácoras pasivas. MargenVivo
            combina motor financiero en tiempo real, integraciones oficiales de Costa Rica, 8 agentes de IA y
            cumplimiento normativo en una sola arquitectura.
          </p>
        </section>

        {/* 4 Pilares */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {PILARES.map(({ icon: Icon, titulo, texto }) => (
            <div key={titulo} className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#059669] p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
              <Icon className="w-6 h-6 text-[#0284C7] dark:text-[#38BDF8] mb-3" />
              <h2 className="text-base font-bold text-[#0F172A] dark:text-slate-100">{titulo}</h2>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed dark:text-slate-300">{texto}</p>
            </div>
          ))}
        </section>

        {/* Tabla Comparativa */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
          <div className="bg-[#0F172A] text-white px-6 py-4">
            <h2 className="text-lg font-bold">Comparativa: MargenVivo vs. Sistemas PyME Tradicionales</h2>
          </div>
          <div className="p-6 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-[#475569] dark:border-slate-700 dark:text-slate-300">
                  <th className="py-3 pr-4">Capacidad</th>
                  <th className="py-3 pr-4">Sistemas Tradicionales</th>
                  <th className="py-3">MargenVivo Enterprise CR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {COMPARATIVA.map((row) => (
                  <tr key={row.criterio}>
                    <td className="py-3.5 pr-4 font-bold text-slate-900 dark:text-slate-100">{row.criterio}</td>
                    <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-start gap-1.5">
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        {row.tradicional}
                      </span>
                    </td>
                    <td className="py-3.5 text-emerald-800 font-medium dark:text-emerald-300">
                      <span className="inline-flex items-start gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        {row.margenvivo}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="text-center">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm shadow-sm"
          >
            Solicitar cuenta para tu PyME
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </main>

      <Footer />
    </div>
  );
}
