import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { createVenta, getClientes, getItems, getVentas } from '../api/finanzasService';
import { formatCurrency, formatNumber } from '../utils/formatters';

export default function VentasPage() {
  const { bccr } = useOutletContext() || {};
  const [clientes, setClientes] = useState([]);
  const [items, setItems] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [idCliente, setIdCliente] = useState('');
  const [moneda, setMoneda] = useState('CRC');
  const [descuentoPct, setDescuentoPct] = useState('0');
  const [lineas, setLineas] = useState([{ id_item: '', cantidad: '1', precio_unitario: '' }]);
  const [ultimoResultado, setUltimoResultado] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const cargar = () => {
    getClientes().then(setClientes).catch(() => {});
    getItems().then(setItems).catch(() => {});
    getVentas().then(setVentas).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  const tasaCompra = Number(bccr?.compra) > 0 ? Number(bccr.compra) : null;
  const tc = moneda === 'USD' ? tasaCompra : 1;

  const updateLinea = (idx, field, val) => {
    setLineas((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const next = { ...l, [field]: val };
        if (field === 'id_item') {
          const found = items.find((it) => String(it.id) === String(val));
          if (found && found.precio_venta > 0 && tc) {
            next.precio_unitario = (found.precio_venta / tc).toFixed(2);
          }
        }
        return next;
      })
    );
  };

  const addLinea = () => setLineas((prev) => [...prev, { id_item: '', cantidad: '1', precio_unitario: '' }]);
  const removeLinea = (idx) => setLineas((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    for (const l of lineas) {
      const item = items.find((it) => String(it.id) === String(l.id_item));
      if (item && item.tipo_item !== 'SERVICIO' && Number(l.cantidad) > Number(item.stock_actual)) {
        toast.error(`Stock insuficiente para ${item.nombre} (disponible: ${item.stock_actual})`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await createVenta({
        id_cliente: idCliente ? Number(idCliente) : null,
        moneda,
        descuento_pct: Number(descuentoPct || 0),
        lineas: lineas.map((l) => ({
          id_item: Number(l.id_item),
          cantidad: Number(l.cantidad),
          precio_unitario: Number(l.precio_unitario),
        })),
      });
      setUltimoResultado(res);
      toast.success('Venta registrada correctamente');
      setLineas([{ id_item: '', cantidad: '1', precio_unitario: '' }]);
      cargar();
    } catch {
      toast.error('No se pudo registrar la venta');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Ventas Bimoneda y Margen Neto</h1>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="idCliente" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Cliente (opcional)</label>
            <select
              id="idCliente"
              value={idCliente}
              onChange={(e) => setIdCliente(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            >
              <option value="">Cliente contado</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre_legal}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="moneda" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Moneda</label>
            <select
              id="moneda"
              value={moneda}
              onChange={(e) => setMoneda(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            >
              <option value="CRC">CRC (₡)</option>
              <option value="USD">
                USD ($ — T/C Compra: {tasaCompra ? formatCurrency(tasaCompra, 'CRC') : 'no disponible'})
              </option>
            </select>
          </div>

          <div>
            <label htmlFor="descuentoPct" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Descuento (%)</label>
            <input
              id="descuentoPct"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={descuentoPct}
              onChange={(e) => setDescuentoPct(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase">Líneas de venta</span>
            <button
              type="button"
              aria-label="Agregar línea"
              onClick={addLinea}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:text-sky-700 dark:hover:text-sky-200 cursor-pointer"
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          {lineas.map((l, idx) => {
            const item = items.find((it) => String(it.id) === String(l.id_item));
            const precioCrc = Number(l.precio_unitario || 0) * (tc ?? 0) * (1 - Number(descuentoPct || 0) / 100);
            const cpp = Number(item?.costo_promedio_ponderado || 0);
            const margenEstPct = precioCrc > 0 ? ((precioCrc - cpp) / precioCrc) * 100 : 0;

            return (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <select
                  required
                  aria-label={`Ítem línea ${idx + 1}`}
                  value={l.id_item}
                  onChange={(e) => updateLinea(idx, 'id_item', e.target.value)}
                  className="md:col-span-5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
                >
                  <option value="">Seleccionar ítem...</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.nombre} (Stock: {formatNumber(it.stock_actual, 2)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  aria-label={`Cantidad línea ${idx + 1}`}
                  placeholder="Cantidad"
                  value={l.cantidad}
                  onChange={(e) => updateLinea(idx, 'cantidad', e.target.value)}
                  className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  aria-label={`Precio unitario línea ${idx + 1}`}
                  placeholder={`Precio (${moneda})`}
                  value={l.precio_unitario}
                  onChange={(e) => updateLinea(idx, 'precio_unitario', e.target.value)}
                  className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm tabular-nums"
                />
                <div className="md:col-span-2 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                  {item ? (
                    <span>
                      CPP: {formatCurrency(cpp, 'CRC')} <br />
                      Margen est:{' '}
                      <strong className={margenEstPct >= 15 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}>
                        {formatNumber(margenEstPct, 1)}%
                      </strong>
                    </span>
                  ) : (
                    '-'
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Eliminar línea ${idx + 1}`}
                  disabled={lineas.length === 1}
                  onClick={() => removeLinea(idx)}
                  className="md:col-span-1 p-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 aria-hidden="true" className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-[#059669] dark:bg-[#059669] hover:bg-[#047857] dark:hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Registrando...' : 'Registrar Venta'}
        </button>
      </form>

      {ultimoResultado && (
        <div role="status" aria-live="polite" className="bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex flex-wrap gap-6 text-sm text-slate-800 dark:text-slate-100">
          <div>
            <span className="text-emerald-700 dark:text-emerald-300">Total Venta:</span>{' '}
            <strong className="tabular-nums">{formatCurrency(ultimoResultado.total_venta ?? ultimoResultado.total, 'CRC')}</strong>
          </div>
          <div>
            <span className="text-emerald-700 dark:text-emerald-300">Margen Neto Calculado:</span>{' '}
            <strong className="tabular-nums">{formatCurrency(ultimoResultado.margen_neto_calculado, 'CRC')}</strong>
          </div>
          <div>
            <span className="text-emerald-700 dark:text-emerald-300">% Margen:</span>{' '}
            <strong className="tabular-nums">{formatNumber(ultimoResultado.porcentaje_margen, 2)}%</strong>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs dark:shadow-none">
        <div className="bg-[#0F172A] dark:bg-slate-800 text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Ventas Recientes ({ventas.length})</h2>
        </div>
        <div className="p-5 overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-700 dark:text-slate-200">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 uppercase">
                <th scope="col" className="py-2 pr-4">Comprobante</th>
                <th scope="col" className="py-2 pr-4">Moneda</th>
                <th scope="col" className="py-2 pr-4 text-right">Total CRC</th>
                <th scope="col" className="py-2 pr-4 text-right">Margen Neto</th>
                <th scope="col" className="py-2 text-right">% Margen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ventas.map((v) => (
                <tr key={v.id_venta || v.id}>
                  <td className="py-2 pr-4 font-medium">{v.numero_comprobante}</td>
                  <td className="py-2 pr-4">{v.moneda}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(v.total_venta ?? v.total, 'CRC')}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(v.margen_neto_calculado, 'CRC')}</td>
                  <td className="py-2 text-right tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        Number(v.porcentaje_margen) >= 15
                          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {formatNumber(v.porcentaje_margen, 2)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
