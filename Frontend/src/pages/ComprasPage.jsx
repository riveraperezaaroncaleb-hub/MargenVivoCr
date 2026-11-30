import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { createCompra, getCompras, getItems, getProveedores } from '../api/finanzasService';
import { formatCurrency } from '../utils/formatters';

export default function ComprasPage() {
  const { bccr } = useOutletContext() || {};
  const [proveedores, setProveedores] = useState([]);
  const [items, setItems] = useState([]);
  const [compras, setCompras] = useState([]);
  const [idProveedor, setIdProveedor] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [moneda, setMoneda] = useState('CRC');
  const [tipoCambio, setTipoCambio] = useState('1');
  const [lineas, setLineas] = useState([{ id_item: '', cantidad: '1', costo_unitario: '' }]);
  const [submitting, setSubmitting] = useState(false);

  const cargar = () => {
    getProveedores().then(setProveedores).catch(() => {});
    getItems().then(setItems).catch(() => {});
    getCompras().then(setCompras).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (moneda === 'USD' && bccr?.venta) {
        setTipoCambio(String(bccr.venta));
      } else if (moneda === 'CRC') {
        setTipoCambio('1');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [moneda, bccr]);

  const updateLinea = (idx, field, val) => {
    setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: val } : l)));
  };

  const addLinea = () => setLineas((prev) => [...prev, { id_item: '', cantidad: '1', costo_unitario: '' }]);
  const removeLinea = (idx) => setLineas((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCompra({
        id_proveedor: Number(idProveedor),
        numero_factura: numeroFactura,
        moneda,
        tipo_cambio: moneda === 'USD' ? Number(tipoCambio) : undefined,
        lineas: lineas.map((l) => ({
          id_item: Number(l.id_item),
          cantidad: Number(l.cantidad),
          costo_unitario: Number(l.costo_unitario),
        })),
      });
      toast.success('Compra registrada. CPP recalculado y alertas evaluadas.');
      setNumeroFactura('');
      setLineas([{ id_item: '', cantidad: '1', costo_unitario: '' }]);
      cargar();
    } catch {
      toast.error('No se pudo registrar la compra');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Registro de Compras y Recálculo CPP</h1>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="idProveedor" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Proveedor</label>
            <select
              id="idProveedor"
              required
              value={idProveedor}
              onChange={(e) => setIdProveedor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            >
              <option value="">Seleccionar...</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre_legal}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="numeroFactura" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">N° Factura</label>
            <input
              id="numeroFactura"
              type="text"
              required
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="FAC-00123"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
            />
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
              <option value="USD">USD ($)</option>
            </select>
          </div>

          <div>
            <label htmlFor="tipoCambio" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Tipo de Cambio</label>
            <input
              id="tipoCambio"
              type="number"
              step="0.01"
              disabled={moneda === 'CRC'}
              value={tipoCambio}
              onChange={(e) => setTipoCambio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm tabular-nums disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-400"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase">Líneas de compra</span>
            <button
              type="button"
              aria-label="Agregar línea"
              onClick={addLinea}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:text-sky-700 dark:hover:text-sky-200 cursor-pointer"
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          {lineas.map((l, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <select
                required
                aria-label={`Ítem línea ${idx + 1}`}
                value={l.id_item}
                onChange={(e) => updateLinea(idx, 'id_item', e.target.value)}
                className="md:col-span-6 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
              >
                <option value="">Seleccionar ítem...</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>{it.sku} — {it.nombre}</option>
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
                aria-label={`Costo unitario línea ${idx + 1}`}
                placeholder={`Costo (${moneda})`}
                value={l.costo_unitario}
                onChange={(e) => updateLinea(idx, 'costo_unitario', e.target.value)}
                className="md:col-span-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm tabular-nums"
              />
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
          ))}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-blue-700 dark:bg-blue-600 hover:bg-blue-800 dark:hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Procesando...' : 'Registrar Compra y Recalcular CPP'}
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-blue-100 dark:border-slate-700 overflow-hidden shadow-2xs dark:shadow-none">
        <div className="bg-[#0F294A] dark:bg-slate-800 text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Historial de Compras ({compras.length})</h2>
        </div>
        <div className="p-5 overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-700 dark:text-slate-200">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 uppercase">
                <th scope="col" className="py-2 pr-4">Factura</th>
                <th scope="col" className="py-2 pr-4">Proveedor</th>
                <th scope="col" className="py-2 pr-4">Moneda</th>
                <th scope="col" className="py-2 pr-4 text-right">T/C</th>
                <th scope="col" className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {compras.map((c) => (
                <tr key={c.id_compra || c.id}>
                  <td className="py-2 pr-4 font-medium">{c.numero_factura}</td>
                  <td className="py-2 pr-4">{c.proveedor?.nombre_legal || '-'}</td>
                  <td className="py-2 pr-4">{c.moneda}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{Number(c.tipo_cambio_aplicado || 1).toFixed(2)}</td>
                  <td className="py-2 text-right tabular-nums font-semibold">
                    {formatCurrency(c.total_compra, c.moneda)}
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
