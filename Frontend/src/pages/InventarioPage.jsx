import { useEffect, useState } from 'react';
import { getItems } from '../api/finanzasService';
import { formatCurrency, formatNumber } from '../utils/formatters';

export default function InventarioPage() {
  const [items, setItems] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [soloCriticos, setSoloCriticos] = useState(false);

  useEffect(() => {
    getItems().then(setItems).catch(() => setItems([]));
  }, []);

  const filtrados = items.filter((it) => {
    const matchText =
      it.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      it.sku?.toLowerCase().includes(busqueda.toLowerCase());
    const matchRunway = !soloCriticos || Number(it.dias_cobertura_estimados) < 7;
    return matchText && matchRunway;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Inventario y Costo Promedio Ponderado</h1>
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Buscar SKU o nombre..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          />
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={soloCriticos}
              onChange={(e) => setSoloCriticos(e.target.checked)}
            />
            Solo cobertura &lt; 7 días
          </label>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Catálogo de Productos e Insumos</h2>
        </div>
        <div className="p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <th className="py-2.5 pr-4">SKU</th>
              <th className="py-2.5 pr-4">Nombre</th>
              <th className="py-2.5 pr-4 text-right">Stock Actual</th>
              <th className="py-2.5 pr-4 text-right">CPP</th>
              <th className="py-2.5 pr-4 text-right">Precio Venta</th>
              <th className="py-2.5 pr-4 text-right">Margen Actual</th>
              <th className="py-2.5 text-right">Cobertura</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtrados.map((it) => {
              const margenPct =
                it.precio_venta > 0
                  ? ((it.precio_venta - it.costo_promedio_ponderado) / it.precio_venta) * 100
                  : 0;
              return (
                <tr key={it.id}>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{it.sku}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{it.nombre}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatNumber(it.stock_actual, 2)}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.costo_promedio_ponderado, 'CRC')}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.precio_venta, 'CRC')}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums font-semibold text-emerald-700">
                    {formatNumber(margenPct, 2)}%
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        it.dias_cobertura_estimados < 7 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {it.dias_cobertura_estimados} d
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
