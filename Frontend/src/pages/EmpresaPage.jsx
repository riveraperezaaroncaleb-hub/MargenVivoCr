import {
  Bot,
  Building2,
  Cpu,
  FileSearch,
  Landmark,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';

const TIPOS_IA = [
  {
    icon: FileSearch,
    titulo: '1. IA de Extracción Documental (AG-01)',
    tipo: 'Pipeline Estructurado (No Chatbot)',
    funcionamiento:
      'Procesa texto OCR, XML o PDF de facturas de proveedores, enmascara cuentas IBAN antes de invocar al modelo y devuelve JSON estructurado.',
    acciones: 'Extrae emisor, cédula, fecha, líneas, impuestos y total para prellenar compras o gastos.',
  },
  {
    icon: Bot,
    titulo: '2. IA Conversacional RAG y Triaje (AG-02 y AG-06)',
    tipo: 'Asistente / Chatbot Controlado',
    funcionamiento:
      'Recupera documentos internos autorizados según el rol JWT (AG-02) o clasifica urgencia y sentimiento minimizando historial privado (AG-06).',
    acciones: 'Responde dudas citando fuentes internas y redacta borradores empáticos de atención al cliente.',
  },
  {
    icon: Cpu,
    titulo: '3. IA Analítica Financiera y Auditoría (AG-04, AG-07 y AG-08)',
    tipo: 'Motor Analítico Híbrido (Reglas + LLM)',
    funcionamiento:
      'Calcula métricas reales sobre Sequelize (CPP, márgenes, fugas, runway < 7 días y bitácoras) sin PII y sintetiza diagnósticos ejecutivos.',
    acciones: 'Detecta fugas presupuestarias, prioriza reposición de stock y audita cumplimiento Ley N.º 8968.',
  },
  {
    icon: Sparkles,
    titulo: '4. IA Generativa Comercial y Operativa (AG-03 y AG-05)',
    tipo: 'Generador Especializado (No Chatbot)',
    funcionamiento:
      'Opera con metadatos públicos de catálogo (AG-03) o elimina teléfono, correo y dirección antes de analizar carga de turnos/RR. HH. (AG-05).',
    acciones: 'Crea campañas promocionales de stock disponible y recomienda redistribución operativa por área.',
  },
];

export default function EmpresaPage() {
  return (
    <div className="relative min-h-screen bg-[#F1F5F9] flex flex-col">
      <AnimatedOrbsBackground variant="light" />
      <PublicNavbar />

      <main id="contenido-principal" tabIndex={-1} className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-5 py-12 sm:px-8 space-y-12">
        {/* Hero Corporativo */}
        <section className="rounded-2xl bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] text-white p-8 sm:p-12 shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-xs font-semibold text-slate-200 mb-4">
            <Building2 className="w-3.5 h-3.5" />
            Perfil Corporativo · Costa Rica
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            MargenVivo Soluciones Financieras S.A.
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-slate-300 leading-relaxed">
            Empresa costarricense de tecnología financiera fundada en San José para transformar la rentabilidad de las
            PyMEs mediante control exacto de inventarios (CPP), trazabilidad tributaria y agentes de inteligencia
            artificial auditables.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-slate-200 uppercase font-semibold">Cédula Jurídica</p>
              <p className="text-base font-bold mt-1 tabular-nums">3-101-854321</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-slate-200 uppercase font-semibold">Sede Central</p>
              <p className="text-base font-bold mt-1">Sabana Norte, San José</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-slate-200 uppercase font-semibold">Cobertura</p>
              <p className="text-base font-bold mt-1">7 Provincias de CR</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-slate-200 uppercase font-semibold">Marco Normativo</p>
              <p className="text-base font-bold mt-1">Ley N.º 8968 y DGT</p>
            </div>
          </div>
        </section>

        {/* Misión, Visión y Equipo */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#059669] p-6 shadow-2xs">
            <Target className="w-5 h-5 text-[#0284C7] mb-3" />
            <h2 className="text-lg font-bold text-[#0F172A]">Misión</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Empoderar a las PyMEs costarricenses con visibilidad financiera en tiempo real, protegiendo sus márgenes
              ante variaciones cambiarias del BCCR y fugas operativas.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 p-6 shadow-2xs">
            <Landmark className="w-5 h-5 text-emerald-600 mb-3" />
            <h2 className="text-lg font-bold text-[#0F172A]">Visión</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Consolidarnos al 2028 como el estándar centroamericano de inteligencia financiera responsable y
              automatización empresarial para comercios y servicios.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-sky-600 p-6 shadow-2xs">
            <Users className="w-5 h-5 text-sky-600 mb-3" />
            <h2 className="text-lg font-bold text-[#0F172A]">Gobierno Corporativo</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Dirección General, Oficialía de Cumplimiento Ley N.º 8968 y Arquitectura de Datos auditada con separación
              estricta por empresa y rol.
            </p>
          </div>
        </section>

        {/* Arquitectura de IA */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Tipos de Inteligencia Artificial y Acciones en MargenVivo</h2>
              <p className="text-xs text-slate-200 mt-0.5">
                8 agentes especializados con sanitización PII previa y bitácora auditable
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            {TIPOS_IA.map(({ icon: Icon, titulo, tipo, funcionamiento, acciones }) => (
              <div key={titulo} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-bold text-[#0F172A] text-sm">
                    <Icon className="w-4 h-4 text-[#0284C7]" />
                    {titulo}
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-[#0F172A]">
                    {tipo}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <strong>Cómo funciona:</strong> {funcionamiento}
                </p>
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-lg p-2.5">
                  <strong>Acciones que realiza:</strong> {acciones}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
