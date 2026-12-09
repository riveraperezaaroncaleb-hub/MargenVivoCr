import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bot, CheckCircle2, FileCheck2, Package, ShieldCheck, ShoppingCart, TrendingUp, User } from 'lucide-react';
import {
  getAlertas,
  getCompras,
  getEmpresaConfig,
  getGastos,
  getItems,
  getMovimientosInventario,
  getVentas,
  resolverAlerta,
} from '../api/finanzasService';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';
import { formatCurrency, formatNumber } from '../utils/formatters';
import AlertaBadge from '../components/shared/AlertaBadge';
import DashboardCharts from '../components/shared/DashboardCharts';
import ImpactSimulatorCard from '../components/shared/ImpactSimulatorCard';
import MercadoGlobalWidget from '../components/shared/MercadoGlobalWidget';
import MovimientosImpactoPanel from '../components/shared/MovimientosImpactoPanel';

const ROLES_VISTA = ['Administrador', 'Colaborador', 'Auditor', 'Cliente'];

export default function DashboardPage() {
  const { user } = useAuth();
  const { bccr } = useOutletContext() || {};
  const rolReal = user?.rol || 'Cliente';
  const [vistaRol, setVistaRol] = useState(rolReal);
  const [items, setItems] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [compras, setCompras] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [empresaConfig, setEmpresaConfig] = useState(null);
  const [auditoriaEventos, setAuditoriaEventos] = useState([]);
  const [iaBitacora, setIaBitacora] = useState([]);
  const [justificaciones, setJustificaciones] = useState({});
  const [ragConsulta, setRagConsulta] = useState('');
  const [ragRespuesta, setRagRespuesta] = useState('');
  const [reporteContable, setReporteContable] = useState(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [reporteEmpresas, setReporteEmpresas] = useState(null);
  const [cargandoReporteEmpresas, setCargandoReporteEmpresas] = useState(false);
  const [misOperaciones, setMisOperaciones] = useState(null);
  const [cargandoOps, setCargandoOps] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => setVistaRol(rolReal), 0);
    return () => window.clearTimeout(id);
  }, [rolReal]);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorCarga('');
    try {
      const esInterno = ['Administrador', 'Colaborador', 'Auditor'].includes(rolReal);
      const esAuditorOAdmin = ['Administrador', 'Auditor'].includes(rolReal);

      const [itemsData, ventasData, comprasData, gastosData, alertasData, movimientosData, empresaData, bitacoraRes, iaRes] = await Promise.all([
        esInterno ? getItems().catch(() => []) : Promise.resolve([]),
        esInterno ? getVentas().catch(() => []) : Promise.resolve([]),
        esInterno ? getCompras().catch(() => []) : Promise.resolve([]),
        esInterno ? getGastos().catch(() => []) : Promise.resolve([]),
        esInterno ? getAlertas('ABIERTA').catch(() => []) : Promise.resolve([]),
        esInterno ? getMovimientosInventario().catch(() => []) : Promise.resolve([]),
        esInterno ? getEmpresaConfig().catch(() => null) : Promise.resolve(null),
        esAuditorOAdmin ? axiosClient.get('/bitacora-accesos').then((r) => r.data || []).catch(() => []) : Promise.resolve([]),
        esAuditorOAdmin ? axiosClient.get('/agentes-ia/bitacora?limite=10').then((r) => r.data || []).catch(() => []) : Promise.resolve([]),
      ]);
      setItems(itemsData);
      setVentas(ventasData);
      setCompras(comprasData);
      setGastos(gastosData);
      setAlertas(alertasData);
      setMovimientos(movimientosData);
      setEmpresaConfig(empresaData);
      setAuditoriaEventos(Array.isArray(bitacoraRes) ? bitacoraRes.slice(0, 8) : []);
      setIaBitacora(Array.isArray(iaRes) ? iaRes.slice(0, 8) : []);
    } catch {
      setErrorCarga('No fue posible sincronizar los datos del dashboard.');
    } finally {
      setLoading(false);
    }
  }, [rolReal]);

  useEffect(() => {
    const id = window.setTimeout(cargar, 0);
    return () => window.clearTimeout(id);
  }, [cargar]);

  const handleResolver = async (idAlerta) => {
    const justificacion = (justificaciones[idAlerta] || '').trim() || 'Revisado y atendido desde Dashboard';
    try {
      await resolverAlerta(idAlerta, justificacion);
      toast.success('Alerta marcada como resuelta');
      cargar();
    } catch {
      toast.error('No se pudo resolver la alerta');
    }
  };

  const handleRagConsulta = async (e) => {
    e.preventDefault();
    if (!ragConsulta.trim()) return;
    try {
      const { data } = await axiosClient.post(
        '/agentes-ia/2/ejecutar',
        { contexto: { consulta: ragConsulta.trim() } },
        { timeout: 60000 }
      );
      setRagRespuesta(data.diagnostico || 'Sin respuesta.');
    } catch (err) {
      const data = err.response?.data;
      const mensaje =
        data?.error ||
        data?.diagnostico ||
        (err.code === 'ECONNABORTED'
          ? 'El asistente tardó demasiado en responder. Intenta de nuevo.'
          : 'No fue posible consultar el asistente RAG');
      toast.error(mensaje);
    }
  };

  const generarReporteContable = async () => {
    setCargandoReporte(true);
    try {
      const { data } = await axiosClient.get('/reportes/contabilidad-diaria');
      setReporteContable(data);
      toast.success('Reporte contable diario generado');
    } catch {
      toast.error('No se pudo generar el reporte contable');
    } finally {
      setCargandoReporte(false);
    }
  };

  const generarReporteEmpresas = async () => {
    setCargandoReporteEmpresas(true);
    try {
      const { data } = await axiosClient.get('/empresas/reportes/ultimo-dia');
      setReporteEmpresas(data);
      toast.success('Reporte de empresas generado');
    } catch {
      toast.error('No se pudo generar el reporte de empresas (requiere rol Admin/Auditor)');
    } finally {
      setCargandoReporteEmpresas(false);
    }
  };

  useEffect(() => {
    let activo = true;
    const cargarOps = async () => {
      setCargandoOps(true);
      try {
        const { data } = await axiosClient.get('/reportes/mis-operaciones');
        if (activo) setMisOperaciones(data);
      } catch {
        if (activo) toast.error('No se pudieron cargar tus operaciones contables');
      } finally {
        if (activo) setCargandoOps(false);
      }
    };
    cargarOps();
    return () => { activo = false; };
  }, []);

  const cargarMisOperaciones = async () => {
    setCargandoOps(true);
    try {
      const { data } = await axiosClient.get('/reportes/mis-operaciones');
      setMisOperaciones(data);
    } catch {
      toast.error('No se pudieron cargar tus operaciones contables');
    } finally {
      setCargandoOps(false);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-slate-200">
            {vistaRol === 'Administrador' && 'Dashboard Ejecutivo (Administrador)'}
            {vistaRol === 'Colaborador' && 'Panel Operativo (Colaborador)'}
            {vistaRol === 'Auditor' && 'Panel de Cumplimiento y Auditoría (Auditor)'}
            {vistaRol === 'Cliente' && 'Portal de Cliente (MK-06)'}
          </h1>
          {loading && (
            <span role="status" aria-live="polite" className="text-xs text-[#0284C7] font-medium dark:text-[#38BDF8]">
              Sincronizando datos...
            </span>
          )}
        </div>

        {rolReal === 'Administrador' && (
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:bg-slate-900 dark:border-slate-700">
            {ROLES_VISTA.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setVistaRol(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  vistaRol === r
                    ? 'bg-[#059669] text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mis operaciones contables */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Mis operaciones contables</h2>
          <button
            type="button"
            onClick={cargarMisOperaciones}
            disabled={cargandoOps}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            {cargandoOps ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>
        <div className="p-5 space-y-4 dark:bg-slate-950">
          {misOperaciones?.resumen && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Total</p><p className="font-bold text-slate-900 dark:text-slate-100">{misOperaciones.resumen.total_operaciones}</p></div>
              <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Ventas</p><p className="font-bold text-emerald-700 dark:text-emerald-300">{misOperaciones.resumen.ventas.cantidad} / {formatCurrency(misOperaciones.resumen.ventas.total, 'CRC')}</p></div>
              <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Compras</p><p className="font-bold text-blue-700 dark:text-blue-300">{misOperaciones.resumen.compras.cantidad} / {formatCurrency(misOperaciones.resumen.compras.total, 'CRC')}</p></div>
              <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Gastos</p><p className="font-bold text-rose-700 dark:text-rose-300">{misOperaciones.resumen.gastos.cantidad} / {formatCurrency(misOperaciones.resumen.gastos.total, 'CRC')}</p></div>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left dark:text-slate-300">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] text-blue-900/70 uppercase dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3">Tipo</th>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Descripción</th>
                  <th className="py-2 pr-3">Contraparte</th>
                  <th className="py-2 pr-3 text-right">Monto</th>
                  <th className="py-2 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(misOperaciones?.operaciones || []).length === 0 ? (
                  <tr><td colSpan="6" className="py-4 text-slate-500">No has realizado operaciones contables todavía.</td></tr>
                ) : (
                  (misOperaciones.operaciones || []).map((op) => (
                    <tr key={op.tipo + '-' + op.id} className="hover:bg-blue-50/30 dark:hover:bg-slate-800">
                      <td className="py-2 pr-3 font-semibold">
                        <span className={'px-2 py-0.5 rounded-full ' + (op.tipo === 'VENTA' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : op.tipo === 'COMPRA' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200')}>{op.tipo}</span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums text-slate-600 dark:text-slate-400">{op.fecha ? String(op.fecha).slice(0, 10) : '-'}</td>
                      <td className="py-2 pr-3 text-slate-800 dark:text-slate-200">{op.descripcion}</td>
                      <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{op.contraparte}</td>
                      <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatCurrency(op.monto, op.moneda)}</td>
                      <td className="py-2 text-right text-slate-600 dark:text-slate-400">{op.estado}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {/* Reportes automáticos (IA) */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-blue-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Reportes automáticos</h2>
        </div>
        <div className="p-5 space-y-6 dark:bg-slate-950">

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Reporte contable del día (IA)</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">Resumen automático de lo registrado hoy (ventas, compras, gastos e inventario), adaptado a tu rol.</p>
              </div>
              <button type="button" onClick={generarReporteContable} disabled={cargandoReporte} className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer">
                {cargandoReporte ? 'Generando...' : 'Generar reporte'}
              </button>
            </div>
            {reporteContable && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>Fecha: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteContable.fecha}</span></span>
                  <span>IA: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteContable.estado_ia}</span></span>
                  {reporteContable.proveedor_modelo && <span>Modelo: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteContable.proveedor_modelo}</span></span>}
                </div>
                {reporteContable.resumen && reporteContable.resumen.total_ventas !== undefined && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Ventas</p><p className="font-bold text-slate-900 dark:text-slate-100">{reporteContable.resumen.cantidad_ventas} / {formatCurrency(reporteContable.resumen.total_ventas, 'CRC')}</p></div>
                    <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Compras</p><p className="font-bold text-slate-900 dark:text-slate-100">{reporteContable.resumen.cantidad_compras} / {formatCurrency(reporteContable.resumen.total_compras, 'CRC')}</p></div>
                    <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Gastos</p><p className="font-bold text-slate-900 dark:text-slate-100">{reporteContable.resumen.cantidad_gastos} / {formatCurrency(reporteContable.resumen.total_gastos, 'CRC')}</p></div>
                    <div className="rounded-lg border border-blue-100 p-2 dark:border-slate-800"><p className="text-slate-500">Resultado bruto</p><p className="font-bold text-slate-900 dark:text-slate-100">{formatCurrency(reporteContable.resumen.utilidad_bruta_estimada, 'CRC')}</p></div>
                  </div>
                )}
                {reporteContable.seccion && (
                  <pre className="whitespace-pre-wrap rounded-lg bg-blue-50 border border-blue-100 p-3.5 text-xs text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 font-sans">{reporteContable.seccion}</pre>
                )}
              </div>
            )}
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Reporte de empresas nuevas (IA)</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">Empresas registradas en el último día con resumen por rol. (Disponible para Admin/Auditor)</p>
              </div>
              <button type="button" onClick={generarReporteEmpresas} disabled={cargandoReporteEmpresas} className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer">
                {cargandoReporteEmpresas ? 'Generando...' : 'Generar reporte'}
              </button>
            </div>
            {reporteEmpresas && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>Empresas nuevas: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteEmpresas.total_empresas}</span></span>
                  <span>IA: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteEmpresas.estado_ia}</span></span>
                  {reporteEmpresas.proveedor_modelo && <span>Modelo: <span className="font-semibold text-slate-700 dark:text-slate-200">{reporteEmpresas.proveedor_modelo}</span></span>}
                </div>
                {reporteEmpresas.contenido && (
                  <pre className="whitespace-pre-wrap rounded-lg bg-blue-50 border border-blue-100 p-3.5 text-xs text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 font-sans">{reporteEmpresas.contenido}</pre>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* PANEL CLIENTE (MK-06) */}
      {vistaRol === 'Cliente' && (
        <div className="space-y-5">
          <ImpactSimulatorCard
            rol="Cliente"
            ventas={ventas}
            compras={compras}
            gastos={gastos}
            items={items}
            tcVenta={bccr?.venta ?? null}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center gap-2">
              <Bot className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold uppercase tracking-wide">Asistente RAG del Negocio (AG-02)</h2>
            </div>
            <form onSubmit={handleRagConsulta} className="p-5 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Consulta sobre políticas, garantías, horarios o catálogo autorizado para clientes.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ragConsulta}
                  onChange={(e) => setRagConsulta(e.target.value)}
                  placeholder="Escribe tu consulta..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:bg-slate-950 dark:border-slate-700"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer"
                >
                  Consultar
                </button>
              </div>
              {ragRespuesta && (
                <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-3.5 text-sm text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100">
                  {ragRespuesta}
                </div>
              )}
            </form>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3 dark:bg-slate-900 dark:border-slate-800">
              <h2 className="text-sm font-bold text-[#0F172A] uppercase dark:text-slate-200">Accesos del Portal</h2>
              <div className="grid gap-2.5">
                <Link to="/agentes-ia" className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-100 text-sm font-medium dark:border-slate-700 dark:hover:bg-slate-800">
                  <Bot className="w-4 h-4 text-[#0284C7]" /> Atención y Soporte IA (AG-02 / AG-06)
                </Link>
                <Link to="/perfil" className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-100 text-sm font-medium dark:border-slate-700 dark:hover:bg-slate-800">
                  <User className="w-4 h-4 text-[#0284C7]" /> Mi Perfil y Privacidad (Ley N.º 8968)
                </Link>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* PANEL COLABORADOR: Accesos rápidos operativos */}
      {vistaRol === 'Colaborador' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/ventas" className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-800">
            <TrendingUp className="w-5 h-5 text-[#0284C7]" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Registrar Venta</p>
              <p className="text-xs text-slate-500">Facturación CRC/USD con margen</p>
            </div>
          </Link>
          <Link to="/compras" className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-800">
            <ShoppingCart className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Registrar Compra</p>
              <p className="text-xs text-slate-500">Actualiza stock y recalcula CPP</p>
            </div>
          </Link>
          <Link to="/inventario" className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-800">
            <Package className="w-5 h-5 text-amber-600" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Ver Inventario</p>
              <p className="text-xs text-slate-500">{itemsBajoRunway} ítems con cobertura &lt; 7d</p>
            </div>
          </Link>
        </div>
      )}

      {/* PANEL AUDITOR: Bitácoras de acceso y agentes IA */}
      {vistaRol === 'Auditor' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold uppercase tracking-wide">Últimos Eventos de Auditoría</h2>
            </div>
            <div className="p-4 space-y-2 text-xs">
              {auditoriaEventos.length === 0 ? (
                <p className="text-slate-500">Sin eventos recientes.</p>
              ) : (
                auditoriaEventos.map((ev) => (
                  <div key={ev.id_evento_acceso} className="flex justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{ev.tipo_evento}</span>
                    <span className="text-slate-500 tabular-nums">{ev.ip_origen || '-'}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#38BDF8]" />
              <h2 className="text-sm font-bold uppercase tracking-wide">Bitácora de Agentes IA</h2>
            </div>
            <div className="p-4 space-y-2 text-xs">
              {iaBitacora.length === 0 ? (
                <p className="text-slate-500">Sin ejecuciones de IA registradas.</p>
              ) : (
                iaBitacora.map((log) => (
                  <div key={log.id_ejecucion} className="flex justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      AG-0{log.numero_agente} · {log.nombre_agente}
                    </span>
                    <span className="text-emerald-700 font-semibold dark:text-emerald-300">{log.estado_ejecucion}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* KPIs y Tablas para roles internos */}
      {vistaRol !== 'Cliente' && (
        <>
          <ImpactSimulatorCard
            rol={vistaRol}
            ventas={ventas}
            compras={compras}
            gastos={gastos}
            items={items}
            tcVenta={bccr?.venta ?? null}
          />
          <DashboardCharts
            ventas={ventas}
            compras={compras}
            gastos={gastos}
            items={items}
            alertas={alertas}
            tcVenta={bccr?.venta ?? null}
          />
          <MovimientosImpactoPanel
            movimientos={movimientos}
            ventas={ventas}
            compras={compras}
            gastos={gastos}
            alertas={alertas}
            umbralMargen={Number(empresaConfig?.umbral_alerta_margen ?? 15)}
            tcVenta={bccr?.venta ?? null}
          />
          {errorCarga && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between">
              <span>{errorCarga}</span>
              <button type="button" onClick={cargar} className="font-semibold underline cursor-pointer">
                Reintentar
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#059669] p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800 dark:border-t-[#10B981]">
          <p className="text-xs font-semibold text-[#475569] uppercase dark:text-slate-400">Ventas Totales</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1 dark:text-slate-100">
            {formatCurrency(totalVentas, 'CRC')}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#0284C7] p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800 dark:border-t-[#38BDF8]">
          <p className="text-xs font-semibold text-[#475569] uppercase dark:text-slate-400">Margen Neto Promedio</p>
          <p className="text-2xl font-bold text-[#0284C7] tabular-nums mt-1 dark:text-[#38BDF8]">
            {formatNumber(margenPromedio, 2)}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800 dark:border-t-amber-400">
          <p className="text-xs font-semibold text-[#475569] uppercase dark:text-slate-400">Cobertura &lt; 7 días</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${itemsBajoRunway > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-slate-900 dark:text-slate-100'}`}>
            {itemsBajoRunway} ítems
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-rose-500 p-5 shadow-2xs dark:bg-slate-900 dark:border-slate-800 dark:border-t-rose-400">
          <p className="text-xs font-semibold text-[#475569] uppercase dark:text-slate-400">Alertas Activas</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${alertas.length > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-[#0284C7] dark:text-[#38BDF8]'}`}>
            {alertas.length}
          </p>
        </div>
      </div>

      {/* Feed de Alertas */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">Feed de Anomalías (AlertaAnomalia)</h2>
          <span className="text-xs text-slate-200">{alertas.length} activas</span>
        </div>
        <div className="p-5 dark:bg-slate-950">
          {alertas.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No hay alertas activas en este momento.</p>
          ) : (
            <div className="space-y-3">
              {alertas.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-1">
                    <AlertaBadge tipo={a.tipo_alerta} severidad={a.severidad} estado={a.estado} />
                    <p className="text-sm text-slate-800 font-medium dark:text-slate-200">{a.diagnostico_detalle}</p>
                    <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Impacto estimado: {formatCurrency(a.impacto_economico_estimado, 'CRC')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      aria-label="Justificación de cierre"
                      placeholder="Justificación de cierre..."
                      value={justificaciones[a.id] || ''}
                      onChange={(e) => setJustificaciones({ ...justificaciones, [a.id]: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white w-48 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolver(a.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer dark:bg-[#059669] dark:hover:bg-emerald-500"
                    >
                      <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5" />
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
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">Catálogo e Inventario CPP</h2>
        </div>
        <div className="p-5 overflow-x-auto dark:bg-slate-950">
          <table className="w-full text-sm text-left dark:text-slate-300">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-[#475569] uppercase dark:border-slate-800 dark:text-slate-400">
                <th scope="col" className="py-2.5 pr-4">SKU</th>
                <th scope="col" className="py-2.5 pr-4">Ítem</th>
                <th scope="col" className="py-2.5 pr-4 text-right">Stock</th>
                <th scope="col" className="py-2.5 pr-4 text-right">CPP</th>
                <th scope="col" className="py-2.5 pr-4 text-right">Precio Venta</th>
                <th scope="col" className="py-2.5 text-right">Cobertura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((it) => (
                <tr key={it.id} className="hover:bg-slate-100 dark:hover:bg-slate-800">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400">{it.sku}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{it.nombre}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatNumber(it.stock_actual, 2)}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.costo_promedio_ponderado, 'CRC')}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.precio_venta, 'CRC')}</td>
                  <td className="py-2.5 text-right tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        it.dias_cobertura_estimados < 7
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                          : 'bg-sky-50 text-[#0F172A] dark:bg-[#0F172A] dark:text-slate-200'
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
        </>
      )}

      {/* Bolsa Mundial, Inversiones y Tesorería PyME (en todos los dashboards) */}
      <MercadoGlobalWidget ventas={ventas} gastos={gastos} items={items} bccr={bccr} />
    </div>
  );
}
