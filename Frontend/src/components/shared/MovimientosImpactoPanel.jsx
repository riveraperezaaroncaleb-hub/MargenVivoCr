import { useMemo } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, History, Wallet } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/formatters';

export default function MovimientosImpactoPanel({
  movimientos = [],
  ventas = [],
  compras = [],
  gastos = [],
  alertas = [],
  umbralMargen = 15,
  tcVenta = null,
}) {
  const resumen = useMemo(() => {
    const tasa = Number(tcVenta) > 0 ? Number(tcVenta) : 0;
    const totalIngresos = ventas.reduce((acc, v) => acc + Number(v.total_venta ?? v.total ?? 0), 0);
    const margenAcumulado = ventas.reduce((acc, v) => acc + Number(v.margen_neto_calculado ?? 0), 0);
    const totalComprasCrc = compras.reduce((acc, c) => {
      const monto = Number(c.total_compra ?? 0);
      const tc = c.moneda === 'USD' ? Number(c.tipo_cambio_aplicado) || tasa : 1;
      return acc + monto * tc;
    }, 0);
    const totalGastosCrc = gastos.reduce((acc, g) => {
      const monto = Number(g.monto ?? 0);
      const tc = g.moneda === 'USD' ? tasa : 1;
      return acc + monto * tc;
    }, 0);

    const flujoNetoCaja = totalIngresos - totalComprasCrc - totalGastosCrc;
    const margenPctReal = totalIngresos > 0 ? (margenAcumulado / totalIngresos) * 100 : 0;
    const comprometeMargen = totalIngresos > 0 && margenPctReal < Number(umbralMargen || 15);

    const movimientosValorizados = movimientos.slice(0, 12).map((m) => {
      const antes = Number(m.stock_anterior || 0);
      const despues = Number(m.stock_resultante || 0);
      const deltaUnidades = despues - antes;
      const costoUnitario = Number(m.costo_unitario_historico || m.item?.costo_promedio_ponderado || 0);
      const impactoCrc = deltaUnidades * costoUnitario;
      return {
        ...m,
        antes,
        despues,
        deltaUnidades,
        costoUnitario,
        impactoCrc,
      };
    });

    return {
      totalIngresos,
      totalComprasCrc,
      totalGastosCrc,
      flujoNetoCaja,
      margenAcumulado,
      margenPctReal,
      comprometeMargen,
      movimientosValorizados,
    };
  }, [movimientos, ventas, compras, gastos, umbralMargen, tcVenta]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
      <div className="bg-[#0F172A] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-emerald-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">
            Consecuencias Monetarias y Bitácora de Impacto
          </h2>
        </div>
        <span className="text-[11px] text-slate-200 tabular-nums">
          Umbral de margen configurado: {formatNumber(umbralMargen, 1)}% | Alertas abiertas: {alertas.length}
        </span>
      </div>

      <div className="p-5 space-y-5">
        {(resumen.comprometeMargen || resumen.flujoNetoCaja < 0) && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800 dark:bg-rose-950/60 dark:border-rose-900 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <strong>Atención financiera:</strong>{' '}
              {resumen.comprometeMargen &&
                `El margen neto promedio (${formatNumber(resumen.margenPctReal, 1)}%) está por debajo del umbral (${formatNumber(umbralMargen, 1)}%). `}
              {resumen.flujoNetoCaja < 0 &&
                `El flujo neto de caja es negativo (${formatCurrency(resumen.flujoNetoCaja)}) por salidas de compras/gastos superiores a ventas.`}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5">
            <p className="text-[11px] uppercase font-semibold text-slate-500 dark:text-slate-400">Flujo Neto de Caja</p>
            <p className={`text-lg font-bold tabular-nums mt-1 ${resumen.flujoNetoCaja >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {formatCurrency(resumen.flujoNetoCaja)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Ingresos − Compras − Gastos</p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5">
            <p className="text-[11px] uppercase font-semibold text-slate-500 dark:text-slate-400">Egresos (Compras + Gastos)</p>
            <p className="text-lg font-bold tabular-nums mt-1 text-amber-600">
              {formatCurrency(resumen.totalComprasCrc + resumen.totalGastosCrc)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Compras {formatCurrency(resumen.totalComprasCrc)} | Gastos {formatCurrency(resumen.totalGastosCrc)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5">
            <p className="text-[11px] uppercase font-semibold text-slate-500 dark:text-slate-400">Margen Neto Acumulado</p>
            <p className="text-lg font-bold tabular-nums mt-1 text-[#0284C7] dark:text-[#38BDF8]">
              {formatCurrency(resumen.margenAcumulado)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {formatNumber(resumen.margenPctReal, 1)}% sobre ventas totales
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5">
            <p className="text-[11px] uppercase font-semibold text-slate-500 dark:text-slate-400">Movimientos Auditados</p>
            <p className="text-lg font-bold tabular-nums mt-1 text-slate-900 dark:text-slate-100">
              {movimientos.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Trazabilidad Antes / Después</p>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 mb-2 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
            <History className="w-3.5 h-3.5" /> Historial de Variación Antes / Después
          </div>
          {resumen.movimientosValorizados.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">Sin movimientos de inventario registrados todavía.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Tipo</th>
                    <th className="py-2 pr-3">Ítem</th>
                    <th className="py-2 pr-3 text-right">Stock Antes → Después</th>
                    <th className="py-2 pr-3 text-right">Impacto Capital</th>
                    <th className="py-2">Motivo / Referencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {resumen.movimientosValorizados.map((m) => (
                    <tr key={m.id_movimiento || `${m.id_item}-${m.fecha_movimiento}`}>
                      <td className="py-2 pr-3 font-semibold">{m.tipo_movimiento}</td>
                      <td className="py-2 pr-3">{m.item?.nombre || `Ítem #${m.id_item}`}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formatNumber(m.antes, 2)} → <strong>{formatNumber(m.despues, 2)}</strong>
                      </td>
                      <td className={`py-2 pr-3 text-right tabular-nums font-semibold ${m.impactoCrc >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        <span className="inline-flex items-center gap-0.5">
                          {m.impactoCrc >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {formatCurrency(m.impactoCrc)}
                        </span>
                      </td>
                      <td className="py-2 text-slate-600 dark:text-slate-300 max-w-xs truncate">{m.motivo || 'Operación estándar'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
