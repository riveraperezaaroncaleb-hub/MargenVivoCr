import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, Landmark, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/formatters';
import { getMercadoGlobal } from '../../api/integracionesService';

export default function MercadoGlobalWidget({ ventas = [], gastos = [], items = [], bccr = null }) {
  const [cotizaciones, setCotizaciones] = useState([]);
  const [tasaBasicaPasiva, setTasaBasicaPasiva] = useState(null);
  const [fuente, setFuente] = useState('');
  const [consultadoEn, setConsultadoEn] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarMercado = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const data = await getMercadoGlobal();
      setCotizaciones(Array.isArray(data?.items) ? data.items : []);
      setTasaBasicaPasiva(data?.tasa_basica_pasiva ?? null);
      setFuente(data?.fuente || '');
      setConsultadoEn(data?.consultado_en || null);
      if (!Array.isArray(data?.items) || data.items.length === 0) {
        setError('La API de mercado no devolvió cotizaciones.');
      }
    } catch {
      setCotizaciones([]);
      setTasaBasicaPasiva(null);
      setError('No fue posible consultar el mercado global en este momento.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(cargarMercado, 0);
    return () => window.clearTimeout(id);
  }, [cargarMercado]);

  const totalVentas = ventas.reduce((acc, v) => acc + Number(v.total_venta ?? v.total ?? 0), 0);
  const totalGastos = gastos.reduce((acc, g) => acc + Number(g.monto || 0), 0);
  const capitalInventario = items.reduce(
    (acc, it) => acc + Number(it.stock_actual || 0) * Number(it.costo_promedio_ponderado || 0),
    0
  );
  const flujoNeto = totalVentas - totalGastos;
  const tieneBccr = bccr?.compra != null && bccr?.venta != null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
      <div className="bg-[#0F172A] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-sky-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Mercado Global y Tesorería PyME</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-200 tabular-nums">
            BCCR: {tieneBccr ? `Compra ₡${formatNumber(bccr.compra, 2)} | Venta ₡${formatNumber(bccr.venta, 2)}` : 'No disponible'}
          </span>
          <button
            type="button"
            onClick={cargarMercado}
            disabled={cargando}
            aria-label="Actualizar cotizaciones reales"
            title="Actualizar cotizaciones reales"
            className="p-1 rounded text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-2.5">
          <p className="text-xs font-bold uppercase text-[#475569] dark:text-[#38BDF8]">
            Cotizaciones reales de mercados e insumos
          </p>

          {cargando ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Consultando cotizaciones reales...</p>
          ) : error ? (
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cotizaciones.map((idx) => {
                const sube = Number(idx.variacion_pct) >= 0;
                const variacion = idx.variacion_pct == null ? null : Number(idx.variacion_pct);
                return (
                  <div
                    key={idx.simbolo}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 flex items-center justify-between gap-2 dark:bg-slate-800/50 dark:border-slate-700"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{idx.nombre}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{idx.nota}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatNumber(idx.valor, 2)}
                      </p>
                      {variacion == null ? (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Sin variación</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                            sube ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {sube ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {sube ? '+' : ''}
                          {formatNumber(variacion, 2)}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!cargando && !error && (
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                Fuente: {fuente || 'API externa'}
                {consultadoEn ? ` · ${new Date(consultadoEn).toLocaleString('es-CR')}` : ''}
              </span>
              {cotizaciones.map((idx) => (
                <a
                  key={idx.simbolo}
                  href={idx.url_verificacion}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-[#0284C7] hover:underline dark:text-[#38BDF8]"
                >
                  {idx.simbolo} <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-3">
          <p className="text-xs font-bold uppercase text-[#475569] dark:text-[#38BDF8] flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5" />
            Tesorería PyME (datos del sistema)
          </p>

          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs space-y-1 dark:bg-emerald-950/30 dark:border-emerald-900">
            <p className="font-bold text-emerald-900 dark:text-emerald-200">Flujo operativo real</p>
            <p className="text-emerald-800 tabular-nums dark:text-emerald-300">
              Capital en inventario: <strong>{formatCurrency(capitalInventario, 'CRC')}</strong>
            </p>
            <p className="text-emerald-800 tabular-nums dark:text-emerald-300">
              Ventas - gastos: <strong>{formatCurrency(flujoNeto, 'CRC')}</strong>
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
              Calculado con ventas, gastos e inventario registrados. Las tasas de inversión se muestran solo cuando
              exista una fuente oficial configurada.
            </p>
          </div>

          {tasaBasicaPasiva && (
            <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-xs space-y-1 dark:bg-sky-950/30 dark:border-sky-900">
              <p className="font-bold text-sky-900 dark:text-sky-200">Tasa Básica Pasiva (BCCR)</p>
              <p className="text-sky-800 tabular-nums dark:text-sky-300">
                <strong>{formatNumber(tasaBasicaPasiva.valor, 2)}%</strong>
                {tasaBasicaPasiva.fecha ? ` · ${tasaBasicaPasiva.fecha}` : ''}
              </p>
              <a
                href="https://gee.bccr.fi.cr/indicadoreseconomicos/Cuadros/frmVerCatCuadro.aspx?CodCuadro=592&Idioma=1"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-[11px] text-sky-700 hover:underline dark:text-sky-300"
              >
                Verificar en BCCR <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
