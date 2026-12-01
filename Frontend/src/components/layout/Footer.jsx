import { Link } from 'react-router-dom';
import { Building2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import MargenVivoLogo from '../shared/MargenVivoLogo';

export default function Footer() {
  return (
    <footer className="bg-[#081529] text-slate-200 border-t border-blue-900/60">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Marca */}
        <div className="space-y-3">
          <MargenVivoLogo size={32} showWordmark />
          <p className="text-xs leading-relaxed text-blue-100/75">
            Plataforma costarricense de inteligencia financiera, inventario por Costo Promedio Ponderado (CPP) y
            automatización con IA para PyMEs.
          </p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-900/60 border border-blue-700/50 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Cumplimiento Ley N.º 8968 · CR
          </div>
        </div>

        {/* Plataforma */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300 mb-3">Plataforma</h3>
          <ul className="space-y-2 text-xs text-blue-100/80">
            <li>
              <Link to="/nosotros" className="hover:text-white transition-colors">
                Sobre la empresa e IA
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white transition-colors">
                Acceso Corporativo
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-white transition-colors">
                Registro de Cuenta
              </Link>
            </li>
            <li>
              <Link to="/dashboard" className="hover:text-white transition-colors">
                Panel Ejecutivo
              </Link>
            </li>
          </ul>
        </div>

        {/* Legal y Gobernanza */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300 mb-3">Legal y Gobernanza</h3>
          <ul className="space-y-2 text-xs text-blue-100/80">
            <li>
              <Link to="/privacidad" className="hover:text-white transition-colors">
                Política de Privacidad (Ley 8968)
              </Link>
            </li>
            <li>
              <Link to="/terminos" className="hover:text-white transition-colors">
                Términos y Condiciones
              </Link>
            </li>
            <li>
              <Link to="/perfil" className="hover:text-white transition-colors">
                Solicitud de Baja / Derechos ARCO
              </Link>
            </li>
          </ul>
        </div>

        {/* Contacto Corporativo */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300 mb-3">Contacto Corporativo</h3>
          <ul className="space-y-2 text-xs text-blue-100/80">
            <li className="flex items-start gap-2">
              <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>MargenVivo Soluciones Financieras S.A. · Céd. 3-101-854321</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>Sabana Norte, Torre Empresarial Piso 6, San José, Costa Rica</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>+506 2201-4500</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>contacto@margenvivo.cr</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-blue-900/60 bg-[#050E1C]">
        <div className="mx-auto max-w-7xl px-5 py-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-blue-200/60">
          <p>© {new Date().getFullYear()} MargenVivo Soluciones Financieras S.A. Todos los derechos reservados.</p>
          <p>Integrado con BCCR y Ministerio de Hacienda de Costa Rica</p>
        </div>
      </div>
    </footer>
  );
}
