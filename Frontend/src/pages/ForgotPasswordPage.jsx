import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import { forgotPasswordRequest } from '../api/authService';

export default function ForgotPasswordPage() {
  const [correo, setCorreo] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await forgotPasswordRequest({ correo });
      setEnviado(true);
    } catch (err) {
      if (err.response?.status === 429) {
        setError('Demasiadas solicitudes. Espera 15 minutos antes de intentar de nuevo.');
      } else {
        setError('No se pudo procesar la solicitud. Intenta nuevamente en unos minutos.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Recuperar acceso"
      subtitle="Te enviaremos un enlace seguro para crear una nueva contraseña"
      footer={
        <Link to="/login" className="font-semibold text-[#0284C7] hover:text-[#0F172A] dark:text-[#38BDF8]">
          Volver a iniciar sesión
        </Link>
      }
    >
      {enviado ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisa también la
            carpeta de spam.
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            El enlace vence en 30 minutos y solo puede usarse una vez.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="correo" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Correo electrónico
            </label>
            <input
              id="correo"
              type="email"
              required
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="usuario@empresa.cr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-[#059669] dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 shadow-sm dark:bg-[#059669] dark:hover:bg-emerald-500"
          >
            {submitting ? 'Enviando...' : 'Enviar enlace de recuperación'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
