import { RefreshCw } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export default function HeaderBccrWidget({ bccr, loading, onRefresh }) {
  const isBccr = bccr?.fuente === 'BCCR';

  return (
    <div className="flex items-center gap-3 bg-blue-50/70 border border-blue-200 rounded-lg px-3.5 py-1.5">
      <div className="text-xs leading-tight">
        <div className="flex items-center gap-2">
          <span className="text-blue-900 font-semibold">Tipo de Cambio USD</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
              isBccr ? 'bg-blue-700 text-white' : 'bg-amber-100 text-amber-800 border border-amber-200'
            }`}
          >
            {bccr?.fuente || 'FALLBACK'}
          </span>
        </div>
        <div className="tabular-nums font-semibold text-slate-900 mt-0.5">
          {bccr ? (
            <>
              Compra: {formatCurrency(bccr.compra, 'CRC')} <span className="text-blue-300 mx-1">|</span> Venta:{' '}
              {formatCurrency(bccr.venta, 'CRC')}
            </>
          ) : (
            'Cargando T/C...'
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        title="Actualizar tipo de cambio BCCR"
        className="p-1.5 rounded-md text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
}
