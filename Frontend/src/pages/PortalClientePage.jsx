import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Package, Receipt, RefreshCw, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  consultarRagCliente,
  getCatalogoCliente,
  getMisComprasCliente,
} from '../api/portalClienteService';
import { formatCurrency, formatNumber } from '../utils/formatters';

function obtenerDatosPortal() {
  return Promise.all([getCatalogoCliente(), getMisComprasCliente()]);
}

export default function PortalClientePage() {
  const [catalogo, setCatalogo] = useState([]);
  const [tipoCambio, setTipoCambio] = useState(null);
  const [compras, setCompras] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [consulta, setConsulta] = useState('');
  const [consultandoRag, setConsultandoRag] = useState(false);
  const [respuestaRag, setRespuestaRag] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [catRes, comprasRes] = await obtenerDatosPortal();
      setCatalogo(catRes.items);
      setTipoCambio(catRes.tipo_cambio);
      setCompras(comprasRes);
    } catch (err) {
      setError(err?.response?.data?.error || 'No fue posible cargar la información del portal.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    obtenerDatosPortal()
      .then(([catRes, comprasRes]) => {
        if (!activo) return;
        setCatalogo(catRes.items);
        setTipoCambio(catRes.tipo_cambio);
        setCompras(comprasRes);
      })
      .catch((err) => {
        if (activo) {
          setError(err?.response?.data?.error || 'No fue posible cargar la información del portal.');
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return catalogo;
    return catalogo.filter(
      (p) =>
        p.nombre?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.categoria?.toLowerCase().includes(q)
    );
  }, [catalogo, busqueda]);

  const handleConsultarRag = async (e) => {
    e.preventDefault();
    const texto = consulta.trim();
    if (!texto) return;
    setConsultandoRag(true);
    try {
      const res = await consultarRagCliente(texto);
      setRespuestaRag(res);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'No fue posible consultar al asistente');
    } finally {
      setConsultandoRag(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
            Portal del Cliente
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8]">
            Consulta el catálogo disponible en CRC y USD, tu historial de compras y el asistente autorizado.
          </p>
        </div>
        <button
          type="button"
          onClick={cargar}
          disabled={cargando}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1E293B] dark:text-[#F8FAFC] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-2 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={cargar} className="font-semibold underline cursor-pointer">
            Reintentar
          </button>
        </div>
      )}

      {/* Bloque 1: Catálogo de productos y servicios en CRC y USD */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
        <div className="bg-[#1E293B] text-white px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#10B981]" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide">
              Catálogo Disponible ({productosFiltrados.length})
            </h2>
          </div>
          <span className="text-[11px] text-[#94A3B8] tabular-nums">
            {tipoCambio?.venta
              ? `TC Venta BCCR: ₡${formatNumber(tipoCambio.venta, 2)} (${tipoCambio.fecha_referencia})`
              : 'Tipo de cambio BCCR no registrado'}
          </span>
        </div>

        <div className="p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto o servicio por nombre, SKU o categoría..."
              aria-label="Buscar en catálogo"
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm dark:border-slate-700 dark:bg-[#090E1A] dark:text-[#F8FAFC]"
            />
          </div>

          {cargando ? (
            <p className="text-xs text-slate-500 py-4 text-center">Cargando catálogo...</p>
          ) : productosFiltrados.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No hay productos o servicios disponibles.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {productosFiltrados.map((item) => (
                <article
                  key={item.id_item}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 dark:border-slate-800 dark:bg-[#090E1A]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">{item.sku}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.disponible
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.disponible ? 'Disponible' : 'Agotado'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{item.nombre}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      {item.categoria || item.tipo_item} · {item.unidad_medida}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
                    <span className="text-base font-bold text-[#10B981] tabular-nums">
                      {formatCurrency(item.precio_crc, 'CRC')}
                    </span>
                    <span className="text-xs font-semibold text-sky-600 dark:text-[#38BDF8] tabular-nums">
                      {item.precio_usd !== null ? formatCurrency(item.precio_usd, 'USD') : 'USD N/D'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bloques 2 y 3: Historial de compras propias + Widget RAG AG-02 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
          <div className="bg-[#1E293B] text-white px-4 py-3 flex items-center gap-2 border-b border-slate-700">
            <Receipt className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide">
              Historial de Mis Compras ({compras.length})
            </h2>
          </div>

          <div className="p-4 overflow-x-auto">
            {cargando ? (
              <p className="text-xs text-slate-500 py-4 text-center">Cargando compras...</p>
            ) : compras.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Aún no tienes compras registradas.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Comprobante</th>
                    <th className="py-2 pr-3">Fecha</th>
                    <th className="py-2 pr-3">Moneda</th>
                    <th className="py-2 pr-3 text-right">Impuestos</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {compras.map((c) => (
                    <tr key={c.id_venta}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        <div>{c.numero_comprobante}</div>
                        {Array.isArray(c.detalles) && c.detalles.length > 0 && (
                          <div className="text-[11px] font-sans font-normal text-slate-500 dark:text-[#94A3B8]">
                            {c.detalles
                              .map((d) => `${d.item?.nombre || `Ítem #${d.id_item}`} x${formatNumber(d.cantidad, 0)}`)
                              .join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {c.fecha_venta ? new Date(c.fecha_venta).toLocaleDateString('es-CR') : '—'}
                      </td>
                      <td className="py-2.5 pr-3">{c.moneda}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatCurrency(c.impuestos, c.moneda)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums font-bold text-[#10B981]">
                        {formatCurrency(c.total_venta, c.moneda)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
          <div className="bg-[#1E293B] text-white px-4 py-3 flex items-center gap-2 border-b border-slate-700">
            <Bot className="w-4 h-4 text-[#10B981]" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide">
              Asistente RAG del Negocio (AG-02)
            </h2>
          </div>

          <form onSubmit={handleConsultarRag} className="p-4 space-y-3">
            <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
              Consulta garantías, devoluciones, horarios de atención y políticas autorizadas para clientes.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                placeholder="Escribe tu consulta..."
                aria-label="Consulta al asistente RAG"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm dark:border-slate-700 dark:bg-[#090E1A] dark:text-[#F8FAFC]"
              />
              <button
                type="submit"
                disabled={consultandoRag || !consulta.trim()}
                className="rounded-lg bg-[#10B981] px-4 py-2 text-xs sm:text-sm font-semibold text-[#090E1A] hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
              >
                {consultandoRag ? 'Consultando...' : 'Consultar'}
              </button>
            </div>

            {respuestaRag && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs dark:border-slate-700 dark:bg-[#090E1A]">
                <p className="text-slate-800 dark:text-[#F8FAFC] leading-relaxed">{respuestaRag.diagnostico}</p>
                {Array.isArray(respuestaRag.coincidencias) && respuestaRag.coincidencias.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Fuentes: {respuestaRag.coincidencias.map((c) => c.cita || c.titulo).join(' | ')}
                  </div>
                )}
              </div>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
