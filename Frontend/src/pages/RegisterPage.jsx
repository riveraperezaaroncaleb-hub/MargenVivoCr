import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosClient from '../api/axiosClient';
import AnimatedOrbsBackground from '../components/shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../components/shared/MargenVivoLogo';

export default function RegisterPage() {
  const [form, setForm] = useState({
    id_empresa: 1,
    nombre_completo: '',
    correo: '',
    identificacion: '',
    departamento_area: '',
    rol_solicitado: 'Cliente',
    password: '',
    acepto_terminos: false,
    acepto_privacidad: false,
  });
  const [enviada, setEnviada] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await axiosClient.post('/solicitudes-registro/solicitar', {
        ...form,
        id_empresa: Number(form.id_empresa || 1),
      });
      toast.success('Solicitud enviada para aprobación del Administrador');
      setEnviada(true);
    } catch (err) {
      const detalles = err.response?.data?.detalles;
      const msg = Array.isArray(detalles)
        ? detalles.map((d) => d.mensaje || d).join(' | ')
        : err.response?.data?.error || 'No se pudo enviar la solicitud';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#1E293B] flex items-center justify-center p-4 overflow-hidden">
      <AnimatedOrbsBackground variant="dark" />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-8 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100">
        <div className="flex items-center justify-between mb-5">
          <MargenVivoLogo size={36} showWordmark darkText />
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--mv-surface-soft)] text-[var(--mv-sky)]">
            Ley N.º 8968
          </span>
        </div>

        {enviada ? (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Solicitud Enviada</h1>
            <p className="text-sm text-slate-600">
              Tu solicitud de creación de cuenta fue registrada. Un <strong>Administrador</strong> la revisará y
              aprobará para que puedas ingresar al sistema.
            </p>
            <Link
              to="/login"
              className="inline-block px-5 py-2.5 rounded-lg bg-[var(--mv-emerald-dark)] hover:bg-[var(--mv-emerald-dark)] text-white text-sm font-semibold"
            >
              Ir al Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[var(--mv-sky)]" />
                Solicitar Acceso al Sistema
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Completa tus datos; el Administrador aprobará tu cuenta antes de activarla.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Nombre completo"
                required
                value={form.nombre_completo}
                onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
              />
              <input
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                type="email"
                placeholder="Correo electrónico"
                required
                value={form.correo}
                onChange={(e) => setForm({ ...form, correo: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Cédula CR (1-1456-0789)"
                required
                value={form.identificacion}
                onChange={(e) => setForm({ ...form, identificacion: e.target.value })}
              />
              <select
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={form.rol_solicitado}
                onChange={(e) => setForm({ ...form, rol_solicitado: e.target.value })}
              >
                <option value="Cliente">Rol: Cliente</option>
                <option value="Colaborador">Rol: Colaborador</option>
                <option value="Auditor">Rol: Auditor</option>
              </select>
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Área / Departamento (opcional)"
                value={form.departamento_area}
                onChange={(e) => setForm({ ...form, departamento_area: e.target.value })}
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                type="number"
                min="1"
                placeholder="ID Empresa"
                required
                value={form.id_empresa}
                onChange={(e) => setForm({ ...form, id_empresa: e.target.value })}
              />
              <input
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                type="password"
                placeholder="Contraseña (mín. 8 chars, Mayús, Minús, Núm, Símb)"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.acepto_terminos}
                  onChange={(e) => setForm({ ...form, acepto_terminos: e.target.checked })}
                />
                <span>
                  Acepto los <Link to="/terminos" className="text-[var(--mv-sky)] underline">Términos de Uso</Link>
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.acepto_privacidad}
                  onChange={(e) => setForm({ ...form, acepto_privacidad: e.target.checked })}
                />
                <span>
                  Acepto la <Link to="/privacidad" className="text-[var(--mv-sky)] underline">Política de Privacidad (Ley N.º 8968)</Link>
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[var(--mv-emerald-dark)] hover:bg-[var(--mv-emerald-dark)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Enviando solicitud...' : 'Enviar Solicitud de Cuenta'}
            </button>

            <p className="text-xs text-center text-slate-500">
              ¿Ya tienes cuenta?{' '}
              <Link to="/login" className="text-[var(--mv-sky)] font-semibold hover:underline">
                Inicia sesión
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
