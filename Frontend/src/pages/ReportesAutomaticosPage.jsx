import { useState } from 'react';
import toast from 'react-hot-toast';
import { FileCheck2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { formatCurrency } from '../utils/formatters';
import { useAuth } from '../context/useAuth';

export default function ReportesAutomaticosPage() {
  const { user } = useAuth();
  const rol = user?.rol || 'Cliente';
  const [reporteContable, setReporteContable] = useState(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [reporteEmpresas, setReporteEmpresas] = useState(null);
  const [cargandoReporteEmpresas, setCargandoReporteEmpresas] = useState(false);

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

  const puedeEmpresas = ['Administrador', 'Auditor'].includes(rol);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-950 dark:text-blue-200">Reportes automáticos</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Reportes generados con IA (DeepSeek) a partir de la actividad real del sistema. Los archivos se guardan en formato Markdown (.md).
        </p>
      </div>

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-blue-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Reportes automáticos (IA)</h2>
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
                <p className="text-xs text-slate-600 dark:text-slate-300">Empresas registradas en el último día con resumen por rol. {puedeEmpresas ? '' : '(Disponible para Admin/Auditor)'}</p>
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
    </div>
  );
}
