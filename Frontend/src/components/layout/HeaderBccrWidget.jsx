import { RefreshCw } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export default function HeaderBccrWidget({ bccr, loading, onRefresh }) {
  const isBccr = bccr?.fuente === 'BCCR';
  const tieneTipoCambio = bccr?.compra != null && bccr?.venta != null;

  return (
    <div className="flex items-center gap-3 bg-[#F8FAFC] border border-slate-300 rounded-lg px-3.5 py-1.5 dark:bg-slate-800 dark:border-slate-700">
      <div className="text-xs leading-tight">
        <div className="flex items-center gap-2">
          <span className="text-[#0F172A] font-semibold dark:text-slate-100">Tipo de Cambio USD</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
              isBccr
                ? 'bg-[#0284C7] text-white'
                : 'bg-amber-100 text-[#D97706] border border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
            }`}
          >
            {bccr?.fuente || 'SIN_DATOS'}
          </span>
        </div>
        <div className="tabular-nums font-semibold text-[#0F172A] mt-0.5 dark:text-slate-100" aria-live="polite">
          {loading && !bccr ? (
            'Cargando T/C...'
          ) : tieneTipoCambio ? (
            <>
              Compra: {formatCurrency(bccr.compra, 'CRC')} <span className="text-[#475569] mx-1 dark:text-slate-400" aria-hidden="true">|</span> Venta:{' '}
              {formatCurrency(bccr.venta, 'CRC')}
            </>
          ) : (
            'T/C no disponible'
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="Actualizar tipo de cambio BCCR"
        title="Actualizar tipo de cambio BCCR"
        className="p-1.5 rounded-md text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer disabled:opacity-50 dark:text-sky-300 dark:hover:bg-slate-700"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
      </button>
    </div>
  );
}
