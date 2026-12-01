import { Link } from 'react-router-dom';
import {
  ArrowLeft,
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
import MargenVivoLogo from '../components/shared/MargenVivoLogo';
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

      <header className="relative z-10 bg-white/95 backdrop-blur-xs border-b border-blue-100">
        <div className="mx-auto max-w-7xl px-5 py-4 sm:px-8 flex items-center justify-between">
          <Link to="/">
            <MargenVivoLogo size={34} showWordmark darkText />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-800"
            >
              <ArrowLeft className="w-4 h-4" />
              Inicio
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
            >
              Acceder
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-5 py-12 sm:px-8 space-y-12">
        {/* Hero Corporativo */}
        <section className="rounded-2xl bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] text-white p-8 sm:p-12 shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-xs font-semibold text-blue-200 mb-4">
            <Building2 className="w-3.5 h-3.5" />
            Perfil Corporativo · Costa Rica
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            MargenVivo Soluciones Financieras S.A.
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-blue-100/85 leading-relaxed">
            Empresa costarricense de tecnología financiera fundada en San José para transformar la rentabilidad de las
            PyMEs mediante control exacto de inventarios (CPP), trazabilidad tributaria y agentes de inteligencia
            artificial auditables.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-blue-200 uppercase font-semibold">Cédula Jurídica</p>
              <p className="text-base font-bold mt-1 tabular-nums">3-101-854321</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-blue-200 uppercase font-semibold">Sede Central</p>
              <p className="text-base font-bold mt-1">Sabana Norte, San José</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-blue-200 uppercase font-semibold">Cobertura</p>
              <p className="text-base font-bold mt-1">7 Provincias de CR</p>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 p-4">
              <p className="text-blue-200 uppercase font-semibold">Marco Normativo</p>
              <p className="text-base font-bold mt-1">Ley N.º 8968 y DGT</p>
            </div>
          </div>
        </section>

        {/* Misión, Visión y Equipo */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-blue-700 p-6 shadow-2xs">
            <Target className="w-5 h-5 text-blue-700 mb-3" />
            <h2 className="text-lg font-bold text-blue-950">Misión</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Empoderar a las PyMEs costarricenses con visibilidad financiera en tiempo real, protegiendo sus márgenes
              ante variaciones cambiarias del BCCR y fugas operativas.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-emerald-600 p-6 shadow-2xs">
            <Landmark className="w-5 h-5 text-emerald-600 mb-3" />
            <h2 className="text-lg font-bold text-blue-950">Visión</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Consolidarnos al 2028 como el estándar centroamericano de inteligencia financiera responsable y
              automatización empresarial para comercios y servicios.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-sky-600 p-6 shadow-2xs">
            <Users className="w-5 h-5 text-sky-600 mb-3" />
            <h2 className="text-lg font-bold text-blue-950">Gobierno Corporativo</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Dirección General, Oficialía de Cumplimiento Ley N.º 8968 y Arquitectura de Datos auditada con separación
              estricta por empresa y rol.
            </p>
          </div>
        </section>

        {/* Arquitectura de IA */}
        <section className="bg-white rounded-2xl border border-blue-100 overflow-hidden shadow-2xs">
          <div className="bg-[#0F294A] text-white px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Tipos de Inteligencia Artificial y Acciones en MargenVivo</h2>
              <p className="text-xs text-blue-200 mt-0.5">
                8 agentes especializados con sanitización PII previa y bitácora auditable
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            {TIPOS_IA.map(({ icon: Icon, titulo, tipo, funcionamiento, acciones }) => (
              <div key={titulo} className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-bold text-blue-950 text-sm">
                    <Icon className="w-4 h-4 text-blue-700" />
                    {titulo}
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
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
