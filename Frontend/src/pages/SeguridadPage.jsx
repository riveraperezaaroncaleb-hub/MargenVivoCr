import { Database, FileCheck2, KeyRound, Lock, ShieldAlert, ShieldCheck, UserCheck } from 'lucide-react';
import PublicNavbar from '../components/layout/PublicNavbar';
import Footer from '../components/layout/Footer';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';

const CONTROLES = [
  {
    icon: Lock,
    titulo: 'Autenticación y Cookies HttpOnly',
    detalle: 'Contraseñas cifradas con bcrypt (10 rondas), JWT firmado con expiración controlada, cookies HttpOnly + SameSite=Strict y protección CSRF.',
  },
  {
    icon: UserCheck,
    titulo: 'RBAC y Aislamiento Multiempresa',
    detalle: 'Control estricto por rol (Administrador, Colaborador, Auditor, Cliente) validado en backend y aislamiento por id_empresa contra fugas entre tenants.',
  },
  {
    icon: ShieldAlert,
    titulo: 'Protección OWASP Top 10',
    detalle: 'Cabeceras Helmet (CSP, HSTS, X-Frame-Options: DENY), CORS restringido por allowlist, anti-HPP, rate limiting en login y ORM Sequelize sin SQL puro.',
  },
  {
    icon: Database,
    titulo: 'Gobernanza Ley N.º 8968 (Costa Rica)',
    detalle: 'Consentimiento informado con hash probatorio SHA-256, aprobación administrativa de cuentas, anonimización verificada y retención fiscal DGT de 5 años.',
  },
  {
    icon: FileCheck2,
    titulo: 'Auditoría y Trazabilidad Total',
    detalle: 'Registro inmutable de inicios de sesión, rechazos de acceso, overrides cambiarios y ejecuciones de IA en bitácoras dedicadas.',
  },
  {
    icon: KeyRound,
    titulo: 'Sanitización PII antes de IA',
    detalle: 'Enmascaramiento automático de cuentas IBAN y omisión de correos, teléfonos y cédulas antes de enviar contexto a proveedores de inteligencia artificial.',
  },
];

export default function SeguridadPage() {
  return (
    <div className="relative min-h-screen bg-[#F1F5F9] flex flex-col dark:bg-[#07111F]">
      <AnimatedOrbsBackground variant="light" />
      <PublicNavbar />

      <main id="contenido-principal" tabIndex={-1} className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-5 py-12 sm:px-8 space-y-10">
        <section className="rounded-2xl bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] text-white p-8 sm:p-12 shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-xs font-semibold text-emerald-200 mb-4">
            <ShieldCheck className="w-4 h-4" />
            Seguridad Empresarial y Ley N.º 8968
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Protección de Datos, Auditoría y Cumplimiento Normativo
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-slate-300">
            Arquitectura diseñada bajo estándares OWASP Top 10 y la Ley de Protección de la Persona frente al
            Tratamiento de sus Datos Personales de Costa Rica.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CONTROLES.map(({ icon: Icon, titulo, detalle }) => (
            <article key={titulo} className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#059669] p-6 shadow-2xs dark:bg-slate-900 dark:border-slate-800">
              <div className="inline-flex p-2.5 rounded-lg bg-[#F8FAFC] text-[#0284C7] dark:bg-[#0F172A] dark:text-[#38BDF8]">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[#0F172A] dark:text-slate-100">{titulo}</h2>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed dark:text-slate-300">{detalle}</p>
            </article>
          ))}
        </section>
      </main>

      <Footer />
    </div>
  );
}
