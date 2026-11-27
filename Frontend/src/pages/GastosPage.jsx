import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { createGasto, getCategoriasOperativas, getGastos } from '../api/finanzasService';
import { formatCurrency } from '../utils/formatters';

export default function GastosPage() {
  const [categorias, setCategorias] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [alertaGenerada, setAlertaGenerada] = useState(null);
  const [form, setForm] = useState({
    id_categoria_operativa: '',
    descripcion: '',
    monto: '',
    moneda: 'CRC',
    fecha: new Date().toISOString().slice(0, 10),
  });
  const [submitting, setSubmitting] = useState(false);

  const cargar = () => {
    getCategoriasOperativas().then(setCategorias).catch(() => {});
    getGastos().then(setGastos).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlertaGenerada(null);
    try {
      const res = await createGasto({
        ...form,
        id_categoria_operativa: Number(form.id_categoria_operativa),
        monto: Number(form.monto),
      });
      if (res.alerta_generada) {
        setAlertaGenerada(res.alerta_generada);
        toast.error('¡Alerta de desviación presupuestaria / fuga detectada!');
      } else {
        toast.success('Gasto operativo registrado');
      }
      setForm({ ...form, descripcion: '', monto: '' });
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error registrando gasto');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Gastos Operativos y Control de Fugas</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <select
            required
            value={form.id_categoria_operativa}
            onChange={(e) => setForm({ ...form, id_categoria_operativa: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Categoría operativa...</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} (Ppto: {formatCurrency(c.presupuesto_mensual, 'CRC')})
              </option>
            ))}
          </select>

          <input
            type="text"
            required
            placeholder="Descripción del gasto"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="Monto"
            value={form.monto}
            onChange={(e) => setForm({ ...form, monto: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />

          <select
            value={form.moneda}
            onChange={(e) => setForm({ ...form, moneda: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="CRC">CRC (₡)</option>
            <option value="USD">USD ($)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4">
          <input
            type="date"
            required
            value={form.fecha}
            onChange={(e) => setForm({ ...form, fecha: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : 'Registrar Gasto'}
          </button>
        </div>
      </form>

      {alertaGenerada && (
        <div className="bg-rose-50 border border-rose-300 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-rose-900">
              Desviación Presupuestaria Detectada ({alertaGenerada.tipo_alerta} — {alertaGenerada.severidad})
            </p>
            <p className="text-sm text-rose-800 mt-0.5">{alertaGenerada.diagnostico_detalle}</p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Gastos Registrados ({gastos.length})</h2>
        </div>
        <div className="p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <th className="py-2 pr-4">Fecha</th>
              <th className="py-2 pr-4">Descripción</th>
              <th className="py-2 pr-4">Categoría</th>
              <th className="py-2 text-right">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {gastos.map((g) => (
              <tr key={g.id_gasto || g.id}>
                <td className="py-2 pr-4 tabular-nums">{g.fecha_gasto || g.fecha}</td>
                <td className="py-2 pr-4">{g.descripcion}</td>
                <td className="py-2 pr-4">{g.categoria?.nombre || '-'}</td>
                <td className="py-2 text-right tabular-nums font-semibold">
                  {formatCurrency(g.monto, g.moneda)}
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
