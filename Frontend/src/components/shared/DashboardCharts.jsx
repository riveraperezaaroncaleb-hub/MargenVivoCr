import { useMemo } from 'react';
import { BarChart3, PieChart, TrendingUp } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/formatters';

const DONUT_COLORS = ['#059669', '#0284C7', '#10B981', '#D97706', '#475569'];

export default function DashboardCharts({ ventas = [], compras = [], gastos = [], items = [], alertas = [], tcVenta = null }) {
  const tasaCambio = Number(tcVenta) > 0 ? Number(tcVenta) : null;

  const flujo = useMemo(() => {
    const totalVentas = ventas.reduce((acc, v) => acc + Number(v.total_venta ?? v.total ?? 0), 0);
    const totalCompras = compras.reduce((acc, c) => {
      const monto = Number(c.total_compra ?? 0);
      const tcRegistrado = Number(c.tipo_cambio_aplicado);
      const tc = c.moneda === 'USD' ? (tcRegistrado > 0 ? tcRegistrado : tasaCambio ?? 0) : 1;
      return acc + monto * tc;
    }, 0);
    const totalGastos = gastos.reduce((acc, g) => {
      const monto = Number(g.monto ?? 0);
      const tc = g.moneda === 'USD' ? tasaCambio ?? 0 : 1;
      return acc + monto * tc;
    }, 0);
    const margenNeto = ventas.reduce((acc, v) => acc + Number(v.margen_neto_calculado ?? 0), 0);
    const maxVal = Math.max(totalVentas, totalCompras, totalGastos, margenNeto, 1);

    return {
      maxVal,
      series: [
        { label: 'Ventas', valor: totalVentas, fill: '#059669' },
        { label: 'Compras', valor: totalCompras, fill: '#0284C7' },
        { label: 'Gastos', valor: totalGastos, fill: '#D97706' },
        { label: 'Margen', valor: Math.max(margenNeto, 0), fill: '#10B981' },
      ],
    };
  }, [ventas, compras, gastos, tasaCambio]);

  const serieMargen = useMemo(() => {
    const lista = ventas.slice(0, 8).reverse();
    return lista.map((v, idx) => ({
      id: v.id_venta || v.id || idx,
      label: String(v.numero_comprobante || `V-${idx + 1}`).slice(-6),
      margenPct: Math.min(Math.max(Number(v.porcentaje_margen || 0), 0), 100),
      total: Number(v.total_venta ?? v.total ?? 0),
    }));
  }, [ventas]);

  const gastosDonut = useMemo(() => {
    const mapa = new Map();
    for (const g of gastos) {
      const cat = g.categoria?.nombre || 'Operativo';
      const montoCrc = Number(g.monto || 0) * (g.moneda === 'USD' ? tasaCambio ?? 0 : 1);
      mapa.set(cat, (mapa.get(cat) || 0) + montoCrc);
    }
    const arr = Array.from(mapa.entries())
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    const totalGastos = arr.reduce((a, b) => a + b.total, 0);
    const segmentos = arr.map((item, idx) => {
      const pct = totalGastos > 0 ? (item.total / totalGastos) * 100 : 0;
      const offset = arr.slice(0, idx).reduce(
        (sum, prev) => sum + (totalGastos > 0 ? (prev.total / totalGastos) * 100 : 0),
        0
      );
      return { ...item, pct, offset, color: DONUT_COLORS[idx % DONUT_COLORS.length] };
    });
    return { totalGastos, segmentos };
  }, [gastos, tasaCambio]);

  const topInventario = useMemo(() => {
    const list = items
      .map((it) => ({
        id: it.id,
        nombre: it.nombre,
        valor: Number(it.stock_actual || 0) * Number(it.costo_promedio_ponderado || 0),
        cobertura: Number(it.dias_cobertura_estimados || 0),
      }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);
    const maxVal = Math.max(...list.map((i) => i.valor), 1);
    return list.map((i) => ({ ...i, pct: (i.valor / maxVal) * 100 }));
  }, [items]);

  const conteoAlertas = useMemo(() => {
    const tipos = { MARGEN: 0, RUNWAY: 0, FUGA: 0 };
    for (const a of alertas) {
      if (a.tipo_alerta in tipos) tipos[a.tipo_alerta] += 1;
    }
    return tipos;
  }, [alertas]);

  // Coordenadas SVG para Diagrama de Línea/Área (360x160)
  const lineChart = useMemo(() => {
    const W = 360;
    const H = 150;
    const padX = 28;
    const padY = 18;
    const innerW = W - padX * 2;
    const innerH = H - padY * 2;

    if (serieMargen.length === 0) return null;
    const puntos = serieMargen.map((p, i) => {
      const x = serieMargen.length === 1 ? padX + innerW / 2 : padX + (i / (serieMargen.length - 1)) * innerW;
      const y = padY + innerH - (p.margenPct / 100) * innerH;
      return { ...p, x, y };
    });

    const linePath = puntos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${puntos[puntos.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${puntos[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;
    const umbralY = padY + innerH - (15 / 100) * innerH;

    return { W, H, padX, padY, innerH, puntos, linePath, areaPath, umbralY };
  }, [serieMargen]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Diagrama de Barras Verticales: Flujo Financiero */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-bold uppercase tracking-wide">Diagrama de Flujo Financiero (CRC)</h2>
          </div>
          <span className="text-[11px] text-slate-200">{ventas.length + compras.length + gastos.length} reg.</span>
        </div>
        <div className="p-5">
          <svg viewBox="0 0 360 175" className="w-full h-48 overflow-visible" role="img" aria-label="Diagrama de barras de flujo financiero">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 20 + (1 - t) * 120;
              return (
                <g key={t}>
                  <line x1="20" y1={y} x2="345" y2={y} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
                </g>
              );
            })}
            {flujo.series.map((s, idx) => {
              const barW = 46;
              const gap = 32;
              const x = 42 + idx * (barW + gap);
              const h = s.valor > 0 ? Math.max((s.valor / flujo.maxVal) * 115, 6) : 2;
              const y = 140 - h;
              return (
                <g key={s.label}>
                  <rect x={x} y={y} width={barW} height={h} rx="6" fill={s.fill}>
                    <title>{`${s.label}: ${formatCurrency(s.valor, 'CRC')}`}</title>
                  </rect>
                  <text x={x + barW / 2} y={y - 6} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[9px] font-bold">
                    {s.valor >= 1000 ? `₡${Math.round(s.valor / 1000)}k` : `₡${Math.round(s.valor)}`}
                  </text>
                  <text x={x + barW / 2} y={160} textAnchor="middle" className="fill-slate-500 text-[11px] font-semibold">
                    {s.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 2. Diagrama de Línea y Área: Evolución de Margen % */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold uppercase tracking-wide">Diagrama de Evolución de Margen (%)</h2>
          </div>
          <span className="text-[11px] text-amber-300 font-semibold">Umbral: 15%</span>
        </div>
        <div className="p-5">
          {!lineChart ? (
            <p className="text-sm text-slate-500">Registra ventas para visualizar el diagrama de márgenes.</p>
          ) : (
            <svg viewBox={`0 0 ${lineChart.W} ${lineChart.H + 22}`} className="w-full h-48" role="img" aria-label="Diagrama de línea de margen por venta">
              <defs>
                <linearGradient id="mvAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 25, 50, 75, 100].map((val) => {
                const y = lineChart.padY + lineChart.innerH - (val / 100) * lineChart.innerH;
                return (
                  <g key={val}>
                    <line x1={lineChart.padX} y1={y} x2={lineChart.W - lineChart.padX} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text x={lineChart.padX - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px]">
                      {val}%
                    </text>
                  </g>
                );
              })}
              {/* Línea umbral 15% */}
              <line
                x1={lineChart.padX}
                y1={lineChart.umbralY}
                x2={lineChart.W - lineChart.padX}
                y2={lineChart.umbralY}
                stroke="#D97706"
                strokeDasharray="4 2"
                strokeWidth="1.5"
              />
              <path d={lineChart.areaPath} fill="url(#mvAreaGrad)" />
              <path d={lineChart.linePath} fill="none" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round" />
              {lineChart.puntos.map((p) => (
                <g key={p.id}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4.5"
                    fill={p.margenPct < 15 ? '#DC2626' : '#059669'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  >
                    <title>{`${p.label}: ${formatNumber(p.margenPct, 2)}% (${formatCurrency(p.total, 'CRC')})`}</title>
                  </circle>
                  <text x={p.x} y={lineChart.H + 14} textAnchor="middle" className="fill-slate-500 text-[9px]">
                    {p.label}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>

      {/* 3. Diagrama de Dona (Donut SVG): Gastos por Categoría y Alertas */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center gap-2">
          <PieChart className="w-4 h-4 text-amber-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Diagrama de Gastos por Categoría y Alertas</h2>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.915" fill="none" stroke="#E2E8F0" strokeWidth="4.2" />
                {gastosDonut.segmentos.map((seg) => (
                  <circle
                    key={seg.nombre}
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="4.2"
                    strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
                    strokeDashoffset={-seg.offset}
                  >
                    <title>{`${seg.nombre}: ${formatCurrency(seg.total, 'CRC')} (${formatNumber(seg.pct, 1)}%)`}</title>
                  </circle>
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[10px] text-slate-500 uppercase font-semibold">Total Gastos</span>
                <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(gastosDonut.totalGastos, 'CRC')}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2">
              {gastosDonut.segmentos.length === 0 ? (
                <p className="text-xs text-slate-500">Sin gastos registrados.</p>
              ) : (
                gastosDonut.segmentos.map((seg) => (
                  <div key={seg.nombre} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                      <span className="text-slate-700 dark:text-slate-200">{seg.nombre}</span>
                    </div>
                    <span className="tabular-nums font-semibold">
                      {formatNumber(seg.pct, 1)}% ({formatCurrency(seg.total, 'CRC')})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2 dark:bg-rose-950/40 dark:border-rose-900">
              <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">MARGEN</p>
              <p className="text-base font-bold tabular-nums text-rose-800 dark:text-rose-200">{conteoAlertas.MARGEN}</p>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 dark:bg-amber-950/40 dark:border-amber-900">
              <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">RUNWAY</p>
              <p className="text-base font-bold tabular-nums text-amber-800 dark:text-amber-200">{conteoAlertas.RUNWAY}</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-2 dark:bg-[#0F172A]/90 dark:border-slate-800">
              <p className="text-[10px] font-semibold text-[#0284C7] dark:text-[#38BDF8]">FUGA</p>
              <p className="text-base font-bold tabular-nums text-[#0F172A] dark:text-slate-200">{conteoAlertas.FUGA}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Diagrama de Barras Horizontales: Capital Inmovilizado Stock × CPP */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-sky-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Diagrama de Capital en Inventario (Stock × CPP)</h2>
        </div>
        <div className="p-5 space-y-3">
          {topInventario.length === 0 ? (
            <p className="text-sm text-slate-500">Sin ítems en catálogo.</p>
          ) : (
            topInventario.map((it) => (
              <div key={it.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-2">{it.nombre}</span>
                  <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                    {formatCurrency(it.valor, 'CRC')} ·{' '}
                    <span className={it.cobertura < 7 ? 'text-rose-600' : 'text-[#0284C7]'}>{it.cobertura}d</span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${it.cobertura < 7 ? 'bg-rose-500' : 'bg-[#059669]'}`}
                    style={{ width: `${Math.max(it.valor > 0 ? 4 : 0, it.pct)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
