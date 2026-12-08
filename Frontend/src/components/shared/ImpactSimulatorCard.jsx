import { useMemo, useState } from 'react';
import { Calculator, TrendingDown, TrendingUp } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/formatters';

export default function ImpactSimulatorCard({
  rol = 'Administrador',
  ventas = [],
  compras = [],
  gastos = [],
  items = [],
  tcVenta = null,
}) {
  const [descuentoExtraPct, setDescuentoExtraPct] = useState(5);
  const [alzaDolarCrc, setAlzaDolarCrc] = useState(15);
  const [ahorroGastosPct, setAhorroGastosPct] = useState(10);

  const simulacion = useMemo(() => {
    const totalVentas = ventas.reduce((acc, v) => acc + Number(v.total_venta ?? v.total ?? 0), 0);
    const margenActual = ventas.reduce((acc, v) => acc + Number(v.margen_neto_calculado ?? 0), 0);
    const capitalInventario = items.reduce(
      (acc, it) => acc + Number(it.stock_actual || 0) * Number(it.costo_promedio_ponderado || 0),
      0
    );

    const comprasUsd = compras
      .filter((c) => c.moneda === 'USD')
      .reduce((acc, c) => acc + Number(c.total_compra || 0), 0);
    const tasaCambio = Number(tcVenta) > 0 ? Number(tcVenta) : null;
    const gastosCrc = gastos.reduce(
      (acc, g) => acc + Number(g.monto || 0) * (g.moneda === 'USD' ? tasaCambio ?? 0 : 1),
      0
    );

    const impactoDescuento = -(totalVentas * (descuentoExtraPct / 100));
    const impactoCambiario = -(comprasUsd * alzaDolarCrc);
    const impactoAhorroGasto = gastosCrc * (ahorroGastosPct / 100);

    const repercusionNetaCapital = impactoDescuento + impactoCambiario + impactoAhorroGasto;
    const capitalBase = Math.max(capitalInventario + margenActual - gastosCrc, 0);
    const capitalProyectado = capitalBase + repercusionNetaCapital;

    const nuevoMargenPct =
      totalVentas > 0 ? ((margenActual + impactoDescuento) / totalVentas) * 100 : 0;

    return {
      totalVentas,
      capitalBase,
      capitalProyectado,
      impactoDescuento,
      impactoCambiario,
      impactoAhorroGasto,
      repercusionNetaCapital,
      nuevoMargenPct,
    };
  }, [ventas, compras, gastos, items, tcVenta, descuentoExtraPct, alzaDolarCrc, ahorroGastosPct]);

  const maxBar = Math.max(simulacion.capitalBase, simulacion.capitalProyectado, 1);
  const esPositivo = simulacion.repercusionNetaCapital >= 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
      <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-amber-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">
            {rol === 'Cliente'
              ? 'Simulador de Impacto Económico (CRC / USD)'
              : 'Simulador de Repercusión en Capital y Margen'}
          </h2>
        </div>
        <span className="text-[11px] text-slate-200">Basado en datos reales del sistema</span>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controles What-If */}
        <div className="lg:col-span-6 space-y-4">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Si aplicas descuento comercial adicional</span>
              <span className="tabular-nums text-rose-600">-{descuentoExtraPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              value={descuentoExtraPct}
              onChange={(e) => setDescuentoExtraPct(Number(e.target.value))}
              className="w-full accent-[#059669]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Si el dólar (BCCR) sube</span>
              <span className="tabular-nums text-amber-600">+₡{alzaDolarCrc}</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              value={alzaDolarCrc}
              onChange={(e) => setAlzaDolarCrc(Number(e.target.value))}
              className="w-full accent-[#059669]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Si optimizas / reduces fugas de gasto</span>
              <span className="tabular-nums text-emerald-600">+{ahorroGastosPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              value={ahorroGastosPct}
              onChange={(e) => setAhorroGastosPct(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>
        </div>

        {/* Gráfica comparativa y repercusión */}
        <div className="lg:col-span-6 flex flex-col justify-between space-y-4 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 dark:bg-slate-800/50 dark:border-slate-700">
          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Capital Operativo Actual</span>
                <span className="tabular-nums">{formatCurrency(simulacion.capitalBase, 'CRC')}</span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#059669]"
                  style={{ width: `${Math.max(5, (simulacion.capitalBase / maxBar) * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Capital Proyectado tras Acción</span>
                <span className="tabular-nums">{formatCurrency(simulacion.capitalProyectado, 'CRC')}</span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full ${esPositivo ? 'bg-emerald-600' : 'bg-rose-600'}`}
                  style={{ width: `${Math.max(5, (simulacion.capitalProyectado / maxBar) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {esPositivo ? (
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              ) : (
                <TrendingDown className="w-4 h-4 text-rose-600" />
              )}
              <span>Repercusión Neta en Capital:</span>
            </div>
            <span
              className={`text-base font-bold tabular-nums ${
                esPositivo ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'
              }`}
            >
              {esPositivo ? '+' : ''}
              {formatCurrency(simulacion.repercusionNetaCapital, 'CRC')}
            </span>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
            Margen proyectado: <strong>{formatNumber(simulacion.nuevoMargenPct, 2)}%</strong> · Impacto cambio USD:{' '}
            <strong>{formatCurrency(simulacion.impactoCambiario, 'CRC')}</strong> · Ahorro gasto:{' '}
            <strong>+{formatCurrency(simulacion.impactoAhorroGasto, 'CRC')}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
