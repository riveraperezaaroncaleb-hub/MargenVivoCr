import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2 } from 'lucide-react';
import { getAlertas, getItems, getVentas, resolverAlerta } from '../api/finanzasService';
import { formatCurrency, formatNumber } from '../utils/formatters';
import AlertaBadge from '../components/shared/AlertaBadge';

export default function DashboardPage() {
  const [items, setItems] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [justificaciones, setJustificaciones] = useState({});
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsData, ventasData, alertasData] = await Promise.all([
        getItems().catch(() => []),
        getVentas().catch(() => []),
        getAlertas('ABIERTA').catch(() => []),
      ]);
      setItems(itemsData);
      setVentas(ventasData);
      setAlertas(alertasData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleResolver = async (idAlerta) => {
    const justificacion = (justificaciones[idAlerta] || '').trim() || 'Revisado y atendido desde Dashboard';
    try {
      await resolverAlerta(idAlerta, justificacion);
      toast.success('Alerta marcada como resuelta');
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo resolver la alerta');
    }
  };

  const totalVentas = ventas.reduce((acc, v) => acc + Number(v.total_venta ?? v.total ?? 0), 0);
  const margenPromedio =
    ventas.length > 0
      ? ventas.reduce((acc, v) => acc + Number(v.porcentaje_margen || 0), 0) / ventas.length
      : 0;
  const itemsBajoRunway = items.filter((it) => Number(it.dias_cobertura_estimados) < 7).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-blue-950">Dashboard Ejecutivo</h1>
        {loading && <span className="text-xs text-blue-600 font-medium">Sincronizando datos...</span>}
      </div>

      {/* Paneles KPI Azules */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-blue-700 p-5 shadow-2xs">
          <p className="text-xs font-semibold text-blue-900/70 uppercase">Ventas Totales</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatCurrency(totalVentas, 'CRC')}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-blue-500 p-5 shadow-2xs">
          <p className="text-xs font-semibold text-blue-900/70 uppercase">Margen Neto Promedio</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {formatNumber(margenPromedio, 2)}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-amber-500 p-5 shadow-2xs">
          <p className="text-xs font-semibold text-blue-900/70 uppercase">Cobertura &lt; 7 días</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${itemsBajoRunway > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
            {itemsBajoRunway} ítems
          </p>
        </div>

        <div className="bg-white rounded-xl border border-blue-100 border-t-4 border-t-rose-500 p-5 shadow-2xs">
          <p className="text-xs font-semibold text-blue-900/70 uppercase">Alertas Activas</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${alertas.length > 0 ? 'text-rose-600' : 'text-blue-700'}`}>
            {alertas.length}
          </p>
        </div>
      </div>

      {/* Feed de Alertas */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">Feed de Anomalías (AlertaAnomalia)</h2>
          <span className="text-xs text-blue-200">{alertas.length} activas</span>
        </div>
        <div className="p-5">
          {alertas.length === 0 ? (
            <p className="text-sm text-slate-500">No hay alertas activas en este momento.</p>
          ) : (
            <div className="space-y-3">
              {alertas.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-lg border border-blue-100 bg-blue-50/40"
                >
                  <div className="space-y-1">
                    <AlertaBadge tipo={a.tipo_alerta} severidad={a.severidad} estado={a.estado} />
                    <p className="text-sm text-slate-800 font-medium">{a.diagnostico_detalle}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Impacto estimado: {formatCurrency(a.impacto_economico_estimado, 'CRC')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Justificación de cierre..."
                      value={justificaciones[a.id] || ''}
                      onChange={(e) => setJustificaciones({ ...justificaciones, [a.id]: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white w-48"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolver(a.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolver
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabla de Catálogo */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Catálogo e Inventario CPP</h2>
        </div>
        <div className="p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-blue-100 text-xs text-blue-900/70 uppercase">
                <th className="py-2.5 pr-4">SKU</th>
                <th className="py-2.5 pr-4">Ítem</th>
                <th className="py-2.5 pr-4 text-right">Stock</th>
                <th className="py-2.5 pr-4 text-right">CPP</th>
                <th className="py-2.5 pr-4 text-right">Precio Venta</th>
                <th className="py-2.5 text-right">Cobertura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id} className="hover:bg-blue-50/30">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{it.sku}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{it.nombre}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatNumber(it.stock_actual, 2)}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.costo_promedio_ponderado, 'CRC')}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.precio_venta, 'CRC')}</td>
                  <td className="py-2.5 text-right tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        it.dias_cobertura_estimados < 7
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {it.dias_cobertura_estimados} días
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
