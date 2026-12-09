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
    } catch {
      toast.error('No se pudo registrar el gasto');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Gastos Operativos y Control de Fugas</h1>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="categoriaOperativa" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Categoría operativa</label>
            <select
              id="categoriaOperativa"
              required
              value={form.id_categoria_operativa}
              onChange={(e) => setForm({ ...form, id_categoria_operativa: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            >
              <option value="">Categoría operativa...</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} (Ppto: {formatCurrency(c.presupuesto_mensual, 'CRC')})
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            required
            aria-label="Descripción del gasto"
            placeholder="Descripción del gasto"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
          />

          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            aria-label="Monto del gasto"
            placeholder="Monto"
            value={form.monto}
            onChange={(e) => setForm({ ...form, monto: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm tabular-nums"
          />

          <div>
            <label htmlFor="monedaGasto" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Moneda</label>
            <select
              id="monedaGasto"
              value={form.moneda}
              onChange={(e) => setForm({ ...form, moneda: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            >
              <option value="CRC">CRC (₡)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <label htmlFor="fechaGasto" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Fecha</label>
            <input
              id="fechaGasto"
              type="date"
              required
              value={form.fecha}
              onChange={(e) => setForm({ ...form, fecha: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#059669] dark:bg-[#059669] hover:bg-[#047857] dark:hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : 'Registrar Gasto'}
          </button>
        </div>
      </form>

      {alertaGenerada && (
        <div role="alert" className="bg-rose-50 dark:bg-rose-950 border border-rose-300 dark:border-rose-800 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle aria-label="Alerta de desviación presupuestaria" className="w-5 h-5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
              Desviación Presupuestaria Detectada ({alertaGenerada.tipo_alerta} — {alertaGenerada.severidad})
            </p>
            <p className="text-sm text-rose-800 dark:text-rose-200 mt-0.5">{alertaGenerada.diagnostico_detalle}</p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs dark:shadow-none">
        <div className="bg-[#0F172A] dark:bg-slate-800 text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Gastos Registrados ({gastos.length})</h2>
        </div>
        <div className="p-5 overflow-x-auto dark:bg-slate-950">
          <table className="w-full text-sm text-left text-slate-700 dark:text-slate-200">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 uppercase">
                <th scope="col" className="py-2 pr-4">Fecha</th>
                <th scope="col" className="py-2 pr-4">Descripción</th>
                <th scope="col" className="py-2 pr-4">Categoría</th>
                <th scope="col" className="py-2 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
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
