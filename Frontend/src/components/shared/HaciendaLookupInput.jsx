import { useState } from 'react';
import { Search, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { consultarHacienda } from '../../api/integracionesService';

export default function HaciendaLookupInput({ value, onChange, onResolved }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const handleLookup = async () => {
    const clean = String(value || '').trim();
    if (!clean) {
      toast.error('Ingrese una identificación para consultar en Hacienda CR');
      return;
    }

    setLoading(true);
    setStatus(null);
    try {
      const res = await consultarHacienda(clean);
      if (res.validado) {
        setStatus({ ok: true, text: `Validado: ${res.nombre_legal} (${res.estado_tributario || 'Activo'})` });
        toast.success('Datos fiscales obtenidos desde Hacienda CR');
        onResolved?.(res);
      } else {
        setStatus({ ok: false, text: res.mensaje || 'No validado en Hacienda; complete manualmente.' });
        toast(res.mensaje || 'No encontrado en Hacienda; puede registrar manualmente', { icon: 'ℹ️' });
        onResolved?.(res);
      }
    } catch {
      setStatus({ ok: false, text: 'Error consultando Hacienda CR; puede continuar manualmente.' });
      toast.error('No se pudo conectar con Hacienda CR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <input
          type="text"
          aria-label="Cédula física o jurídica"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Cédula física o jurídica (ej. 3-101-854321)"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-sky-400"
        />
        <button
          type="button"
          aria-label="Consultar identificación en Hacienda CR"
          onClick={handleLookup}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 dark:bg-sky-600 hover:bg-sky-700 dark:hover:bg-sky-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
        >
          <Search aria-hidden="true" className="w-4 h-4" />
          {loading ? 'Consultando...' : 'Hacienda CR'}
        </button>
      </div>

      {status && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md ${
            status.ok
              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200'
              : 'bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-200'
          }`}
        >
          {status.ok
            ? <CheckCircle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            : <AlertCircle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
}
