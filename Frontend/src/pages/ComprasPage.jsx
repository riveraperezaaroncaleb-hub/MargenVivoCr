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
    if (moneda === 'USD' && bccr?.venta) {
      setTipoCambio(String(bccr.venta));
    } else if (moneda === 'CRC') {
      setTipoCambio('1');
    }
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
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al registrar compra');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Registro de Compras y Recálculo CPP</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Proveedor</label>
            <select
              required
              value={idProveedor}
              onChange={(e) => setIdProveedor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Seleccionar...</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre_legal}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">N° Factura</label>
            <input
              type="text"
              required
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="FAC-00123"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Moneda</label>
            <select
              value={moneda}
              onChange={(e) => setMoneda(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="CRC">CRC (₡)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo de Cambio</label>
            <input
              type="number"
              step="0.01"
              disabled={moneda === 'CRC'}
              value={tipoCambio}
              onChange={(e) => setTipoCambio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 uppercase">Líneas de compra</span>
            <button
              type="button"
              onClick={addLinea}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          {lineas.map((l, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <select
                required
                value={l.id_item}
                onChange={(e) => updateLinea(idx, 'id_item', e.target.value)}
                className="md:col-span-6 rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                placeholder="Cantidad"
                value={l.cantidad}
                onChange={(e) => updateLinea(idx, 'cantidad', e.target.value)}
                className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder={`Costo (${moneda})`}
                value={l.costo_unitario}
                onChange={(e) => updateLinea(idx, 'costo_unitario', e.target.value)}
                className="md:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="button"
                disabled={lineas.length === 1}
                onClick={() => removeLinea(idx)}
                className="md:col-span-1 p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Procesando...' : 'Registrar Compra y Recalcular CPP'}
        </button>
      </form>

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Historial de Compras ({compras.length})</h2>
        </div>
        <div className="p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <th className="py-2 pr-4">Factura</th>
              <th className="py-2 pr-4">Proveedor</th>
              <th className="py-2 pr-4">Moneda</th>
              <th className="py-2 pr-4 text-right">T/C</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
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
