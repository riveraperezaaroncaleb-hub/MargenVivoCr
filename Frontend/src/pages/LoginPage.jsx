import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ email, password });
      toast.success('Bienvenido a MargenVivo');
      navigate('/dashboard');
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        toast.error('Backend no disponible (verifica conexión a MySQL y puerto 3000)');
      } else {
        toast.error(err.response?.data?.error || 'Credenciales inválidas');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden border border-blue-900/30">
        {/* Panel azul corporativo izquierdo */}
        <div className="bg-gradient-to-b from-[#0B1F3A] to-[#173B70] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-blue-500/20 border border-blue-400/30 mb-6">
              <Building2 className="w-4 h-4 text-blue-300" />
              <span className="text-xs font-semibold tracking-wide text-blue-100 uppercase">
                Suite Financiera PyME
              </span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">MargenVivo</h1>
            <p className="text-sm text-blue-100/80 leading-relaxed">
              Plataforma empresarial para control de márgenes CABYS, inventario por Costo Promedio Ponderado y
              detección temprana de anomalías financieras.
            </p>
          </div>

          <div className="pt-8 border-t border-blue-400/20 text-xs text-blue-200/80 space-y-1">
            <p>Integración BCCR y Ministerio de Hacienda CR</p>
            <p>Cumplimiento Ley N.º 8968</p>
          </div>
        </div>

        {/* Formulario derecho */}
        <form onSubmit={handleSubmit} className="p-8 flex flex-col justify-center space-y-5 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-700 text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Acceso Corporativo</h2>
              <p className="text-xs text-slate-500">Ingresa con tus credenciales autorizadas</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@margenvivo.cr"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 shadow-sm"
          >
            {submitting ? 'Verificando...' : 'Ingresar al Panel'}
          </button>
        </form>
      </div>
    </div>
  );
}
