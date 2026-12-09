import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import { resetPasswordRequest } from '../api/authService';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!PASSWORD_REGEX.test(password)) {
      setError('La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo.');
      return;
    }
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordRequest({ token, password });
      setListo(true);
    } catch (err) {
      if (err.response?.status === 429) {
        setError('Demasiados intentos. Espera 15 minutos antes de intentar de nuevo.');
      } else {
        setError(
          err.response?.data?.error ||
            err.response?.data?.detalles?.map((d) => d.mensaje).join(' | ') ||
            'No se pudo restablecer la contraseña.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout
        title="Enlace inválido"
        subtitle="El enlace de recuperación está incompleto"
        footer={
          <Link to="/login" className="font-semibold text-[#0284C7] hover:text-[#0F172A] dark:text-[#38BDF8]">
            Volver a iniciar sesión
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
            Falta el token de recuperación. Solicita un enlace nuevo.
          </div>
          <Link
            to="/recuperar-password"
            className="block w-full text-center py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm transition-colors dark:bg-[#059669] dark:hover:bg-emerald-500"
          >
            Solicitar nuevo enlace
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Nueva contraseña"
      subtitle="Crea una contraseña segura para tu cuenta"
      footer={
        <Link to="/login" className="font-semibold text-[#0284C7] hover:text-[#0F172A] dark:text-[#38BDF8]">
          Volver a iniciar sesión
        </Link>
      }
    >
      {listo ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            Contraseña actualizada correctamente. El enlace quedó invalidado.
          </div>
          <Link
            to="/login"
            className="block w-full text-center py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm transition-colors dark:bg-[#059669] dark:hover:bg-emerald-500"
          >
            Iniciar sesión
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Nueva contraseña
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mín. 8 chars, mayúscula, minúscula, número y símbolo"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-[#059669] dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="confirmacion"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Confirmar contraseña
            </label>
            <input
              id="confirmacion"
              type="password"
              required
              autoComplete="new-password"
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              placeholder="Repite la nueva contraseña"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-[#059669] dark:bg-slate-950 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 shadow-sm dark:bg-[#059669] dark:hover:bg-emerald-500"
          >
            {submitting ? 'Actualizando...' : 'Guardar nueva contraseña'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
