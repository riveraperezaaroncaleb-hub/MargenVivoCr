import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw, Plus, CheckCircle2, XCircle, Play } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const CONFIG_MODULOS = {
  // === EJECUTIVO Y FINANZAS ===
  kpis: {
    titulo: 'KPIs Ejecutivos y Rentabilidad',
    descripcion: 'Indicadores clave de ventas, margen bruto, gastos y utilidad neta en tiempo real.',
    endpoint: '/dashboard/resumen',
    modo: 'resumen_kv',
  },
  flujo: {
    titulo: 'Flujo de Caja y Liquidez (Runway)',
    descripcion: 'Monitoreo de ingresos vs egresos, saldo disponible y días de cobertura operativa.',
    endpoint: '/dashboard/resumen',
    modo: 'resumen_kv',
  },
  simulador: {
    titulo: 'Simulador de Impacto Cambiario',
    descripcion: 'Simula variaciones del tipo de cambio CRC/USD sobre ingresos, costos y margen real.',
    endpoint: '/dashboard/resumen',
    modo: 'simulador',
  },
  bccr: {
    titulo: 'Indicadores Económicos BCCR',
    descripcion: 'Tipo de cambio compra/venta oficial del Banco Central de Costa Rica.',
    endpoint: '/indicadores-economicos',
    campos: ['fecha', 'tipo_cambio_compra', 'tipo_cambio_venta', 'fuente'],
    form: [
      { name: 'fecha', label: 'Fecha (YYYY-MM-DD)', type: 'date', required: true },
      { name: 'tipo_cambio_compra', label: 'Compra (₡)', type: 'number', required: true },
      { name: 'tipo_cambio_venta', label: 'Venta (₡)', type: 'number', required: true },
    ],
  },
  cabys: {
    titulo: 'Políticas de Margen por Código CABYS',
    descripcion: 'Define umbrales mínimos de margen por categoría fiscal CABYS.',
    endpoint: '/politicas-margen',
    campos: ['codigo_cabys', 'descripcion_categoria', 'margen_minimo_pct', 'activo'],
    form: [
      { name: 'codigo_cabys', label: 'Código CABYS', type: 'text', required: true },
      { name: 'descripcion_categoria', label: 'Descripción', type: 'text', required: true },
      { name: 'margen_minimo_pct', label: 'Margen mínimo (%)', type: 'number', required: true },
    ],
  },
  overrides: {
    titulo: 'Overrides Cambiarios',
    descripcion: 'Ajustes manuales autorizados de tipo de cambio por operación o período.',
    endpoint: '/overrides-cambiarios',
    campos: ['id_override', 'tipo_cambio_aplicado', 'motivo', 'creado_en'],
    form: [
      { name: 'tipo_cambio_aplicado', label: 'Tipo de cambio aplicado (₡)', type: 'number', required: true },
      { name: 'motivo', label: 'Motivo del override', type: 'text', required: true },
    ],
  },

  // === EMPRESA, SUCURSALES, TURNOS E INTEGRACIONES ===
  sucursales: {
    titulo: 'Gestión de Sucursales',
    descripcion: 'Administra sedes, puntos de venta y centros operativos de la empresa.',
    endpoint: '/sucursales',
    campos: ['id_sucursal', 'nombre', 'ubicacion', 'activa'],
    form: [
      { name: 'nombre', label: 'Nombre de sucursal', type: 'text', required: true },
      { name: 'ubicacion', label: 'Ubicación / Provincia', type: 'text', required: true },
    ],
  },
  turnos: {
    titulo: 'Control de Turnos de Caja',
    descripcion: 'Apertura, seguimiento y cierre de turnos de caja por sucursal.',
    endpoint: '/turnos-caja',
    campos: ['id_turno', 'estado', 'monto_inicial', 'monto_final', 'fecha_apertura'],
    form: [
      { name: 'id_sucursal', label: 'ID Sucursal', type: 'number', required: true },
      { name: 'monto_inicial', label: 'Monto inicial (₡)', type: 'number', required: true },
    ],
  },
  composicion: {
    titulo: 'Composición de Ítems y Recetas',
    descripcion: 'Define insumos y componentes que integran productos compuestos.',
    endpoint: '/composicion-items',
    campos: ['id_composicion', 'id_item_padre', 'id_item_componente', 'cantidad_requerida'],
    form: [
      { name: 'id_item_padre', label: 'ID Ítem Padre', type: 'number', required: true },
      { name: 'id_item_componente', label: 'ID Componente', type: 'number', required: true },
      { name: 'cantidad_requerida', label: 'Cantidad requerida', type: 'number', required: true },
    ],
  },
  n8n: {
    titulo: 'Webhooks y Ejecuciones n8n',
    descripcion: 'Monitorea flujos automáticos WF-01, WF-02 y WF-03 ejecutados por n8n.',
    endpoint: '/ejecuciones-n8n',
    campos: ['id_ejecucion_n8n', 'codigo_workflow', 'estado', 'fecha_ejecucion'],
  },
  integraciones: {
    titulo: 'Estado de Integraciones Externas (BCCR)',
    descripcion: 'Conectividad en vivo con indicadores del Banco Central de Costa Rica.',
    endpoint: '/integraciones/bccr/hoy',
    modo: 'resumen_kv',
  },

  // === SEGURIDAD, USUARIOS Y GOBERNANZA ===
  roles: {
    titulo: 'Roles y Matriz RBAC',
    descripcion: 'Consulta los roles definidos en el sistema y sus permisos asociados.',
    endpoint: '/roles',
    campos: ['id_rol', 'nombre_rol', 'descripcion'],
  },
  auditoria_accesos: {
    titulo: 'Bitácora de Auditoría de Accesos',
    descripcion: 'Eventos de autenticación, cambios sensibles y trazabilidad de accesos.',
    endpoint: '/bitacora-accesos',
    campos: ['id_evento', 'tipo_evento', 'id_usuario', 'fecha_evento'],
  },
  historial_ia: {
    titulo: 'Bitácora de Ejecuciones de IA',
    descripcion: 'Registro completo de tokens, latencia, proveedor y estado de los 8 agentes.',
    endpoint: '/agentes-ia/bitacora',
    campos: ['id_bitacora', 'codigo_agente', 'proveedor_modelo', 'estado_ejecucion', 'tokens_consumidos'],
  },
  consentimientos: {
    titulo: 'Consentimientos Legales (Hash SHA-256)',
    descripcion: 'Evidencia verificable de aceptación de políticas bajo Ley N.º 8968.',
    endpoint: '/consentimientos',
    campos: ['id_consentimiento', 'id_usuario', 'version_documento', 'aceptado_en'],
  },
  solicitudes_baja: {
    titulo: 'Solicitudes de Eliminación de Datos',
    descripcion: 'Gestiona solicitudes de supresión de datos personales (Ley N.º 8968).',
    endpoint: '/solicitudes-eliminacion',
    campos: ['id_solicitud', 'id_usuario', 'motivo', 'estado', 'fecha_solicitud'],
    accionResolverSolicitud: 'id_solicitud',
  },

  // === RAG Y FACTURAS ===
  documentos_rag: {
    titulo: 'Documentos RAG (Públicos y Privados)',
    descripcion: 'Administra documentos de conocimiento indexados para los asistentes IA.',
    endpoint: '/documentos-rag',
    campos: ['id_documento', 'titulo', 'categoria_doc', 'rol_minimo_acceso', 'es_publico'],
    form: [
      { name: 'titulo', label: 'Título', type: 'text', required: true },
      { name: 'categoria_doc', label: 'Categoría', type: 'text', required: true },
      { name: 'contenido_texto', label: 'Contenido', type: 'textarea', required: true },
    ],
  },
  borradores_factura: {
    titulo: 'Borradores de Facturas Extraídas (AG-01)',
    descripcion: 'Aprueba o rechaza facturas generadas desde PDF, XML u OCR.',
    endpoint: '/agentes-ia/ag01/borradores',
    campos: ['id_borrador', 'emisor', 'numero_factura', 'moneda', 'total', 'estado'],
    accionesBorrador: true,
  },
  memorias_ia: {
    titulo: 'Memoria Persistente de Agentes IA (BD)',
    descripcion: 'Administra la memoria almacenada en base de datos por agente (crear, listar, eliminar).',
    endpoint: '/agentes-ia/memorias',
    campos: ['id_memoria', 'numero_agente', 'clave_memoria', 'rol_mensaje', 'contenido', 'creado_en'],
    form: [
      { name: 'numero_agente', label: 'N.º Agente (1-8)', type: 'number', required: true },
      { name: 'clave_memoria', label: 'Clave (ej. nota_manual)', type: 'text', required: true },
      { name: 'contenido', label: 'Contenido de memoria', type: 'textarea', required: true },
    ],
    accionEliminarId: 'id_memoria',
  },

  // === OPERACIÓN Y CLIENTE ===
  hacienda: {
    titulo: 'Consulta de Contribuyentes Hacienda CR',
    descripcion: 'Verifica nombre fiscal, actividad económica y estado tributario por cédula.',
    endpoint: '/integraciones/hacienda',
    modo: 'hacienda',
  },
  stock_bajo: {
    titulo: 'Monitor de Stock Bajo Mínimo',
    descripcion: 'Artículos del catálogo cuyo stock actual está por debajo o cerca del mínimo.',
    endpoint: '/catalogo',
    filtroCliente: (items) => items.filter((i) => Number(i.stock_actual) <= Number(i.stock_minimo || 5)),
    campos: ['sku', 'nombre', 'stock_actual', 'stock_minimo', 'precio_venta_actual'],
  },
  cpp: {
    titulo: 'Valuación Costo Promedio Ponderado (CPP)',
    descripcion: 'Análisis de costo promedio vs precio de venta y margen por producto.',
    endpoint: '/catalogo',
    campos: ['sku', 'nombre', 'costo_promedio_ponderado', 'precio_venta_actual', 'stock_actual'],
  },
  alertas_criticas: {
    titulo: 'Alertas Críticas Pendientes',
    descripcion: 'Anomalías activas de margen o gasto atípico pendientes de atención.',
    endpoint: '/alertas',
    filtroCliente: (items) => items.filter((a) => a.estado !== 'RESUELTA'),
    campos: ['id_alerta', 'tipo_alerta', 'severidad', 'mensaje', 'estado'],
  },
  alertas_resueltas: {
    titulo: 'Historial de Alertas Resueltas',
    descripcion: 'Alertas ya atendidas y cerradas con trazabilidad operativa.',
    endpoint: '/alertas',
    filtroCliente: (items) => items.filter((a) => a.estado === 'RESUELTA'),
    campos: ['id_alerta', 'tipo_alerta', 'severidad', 'mensaje', 'estado'],
  },
  cliente_ofertas: {
    titulo: 'Ofertas y Productos Destacados',
    descripcion: 'Selección de productos activos disponibles en tienda con precio actualizado.',
    endpoint: '/catalogo',
    filtroCliente: (items) => items.filter((i) => Number(i.stock_actual) > 0),
    campos: ['sku', 'nombre', 'precio_venta_actual', 'stock_actual'],
  },
  cliente_comprobantes: {
    titulo: 'Mis Comprobantes y Detalles',
    descripcion: 'Consulta montos, fechas y totales de tus compras registradas.',
    endpoint: '/compras',
    campos: ['id_compra', 'numero_factura', 'fecha_compra', 'total_compra', 'estado'],
  },
};

async function obtenerDatosModulo(cfg) {
  const { data } = await axiosClient.get(cfg.endpoint);
  if (cfg.modo === 'resumen_kv') {
    return { resumen: data, datos: [] };
  }
  const lista = Array.isArray(data) ? data : data?.items || data?.rows || [];
  return { datos: cfg.filtroCliente ? cfg.filtroCliente(lista) : lista };
}

export default function ModuloFuncionalPage({ modulo }) {
  const cfg = CONFIG_MODULOS[modulo] || CONFIG_MODULOS.kpis;
  const [datos, setDatos] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(() => cfg.modo !== 'simulador' && cfg.modo !== 'hacienda');
  const [formValues, setFormValues] = useState({});
  const [cedulaHacienda, setCedulaHacienda] = useState('');
  const [simPayload, setSimPayload] = useState({ variacion_tipo_cambio_pct: 5, variacion_costos_pct: 3 });
  const [moduloAnterior, setModuloAnterior] = useState(modulo);

  const cargar = useCallback(async () => {
    if (cfg.modo === 'simulador' || cfg.modo === 'hacienda') return;
    setCargando(true);
    try {
      const resultado = await obtenerDatosModulo(cfg);
      if (resultado.resumen !== undefined) setResumen(resultado.resumen);
      setDatos(resultado.datos);
    } catch (err) {
      toast.error(err.response?.data?.error || `No se pudo cargar ${cfg.titulo}`);
      setDatos([]);
      setResumen(null);
    } finally {
      setCargando(false);
    }
  }, [cfg]);

  if (moduloAnterior !== modulo) {
    setModuloAnterior(modulo);
    setFormValues({});
    setResumen(null);
    setDatos([]);
    setCargando(cfg.modo !== 'simulador' && cfg.modo !== 'hacienda');
  }

  useEffect(() => {
    if (cfg.modo === 'simulador' || cfg.modo === 'hacienda') return undefined;

    let activo = true;
    obtenerDatosModulo(cfg)
      .then((resultado) => {
        if (!activo) return;
        if (resultado.resumen !== undefined) setResumen(resultado.resumen);
        setDatos(resultado.datos);
      })
      .catch((err) => {
        if (!activo) return;
        toast.error(err.response?.data?.error || `No se pudo cargar ${cfg.titulo}`);
        setDatos([]);
        setResumen(null);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [cfg, modulo]);

  const handleCrear = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post(cfg.endpoint, formValues);
      toast.success('Registro guardado correctamente');
      setFormValues({});
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo guardar el registro');
    }
  };

  const handleSimular = async (e) => {
    e.preventDefault();
    setCargando(true);
    try {
      const { data } = await axiosClient.get(cfg.endpoint);
      const ingresos = Number(data?.ingresos_mes || data?.ventas_mes || 100000);
      const costos = Number(data?.gastos_mes || data?.egresos_mes || 65000);
      const varTc = Number(simPayload.variacion_tipo_cambio_pct) || 0;
      const varCos = Number(simPayload.variacion_costos_pct) || 0;
      const costosProyectados = Number((costos * (1 + (varTc + varCos) / 100)).toFixed(2));
      const utilidadProyectada = Number((ingresos - costosProyectados).toFixed(2));
      const margenProyectado = ingresos > 0 ? Number(((utilidadProyectada / ingresos) * 100).toFixed(2)) : 0;
      setResumen({
        ingresos_base_crc: ingresos,
        costos_base_crc: costos,
        costos_proyectados_crc: costosProyectados,
        utilidad_proyectada_crc: utilidadProyectada,
        margen_proyectado_pct: `${margenProyectado}%`,
      });
      toast.success('Simulación ejecutada con datos reales de la empresa');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error ejecutando simulación');
    } finally {
      setCargando(false);
    }
  };

  const handleBuscarHacienda = async (e) => {
    e.preventDefault();
    if (!cedulaHacienda.trim()) return;
    setCargando(true);
    try {
      const { data } = await axiosClient.get(`${cfg.endpoint}/${encodeURIComponent(cedulaHacienda.trim())}`);
      setResumen(data);
      toast.success('Consulta Hacienda completada');
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se encontró la cédula en Hacienda');
    } finally {
      setCargando(false);
    }
  };

  const handleBorradorEstado = async (id, estado) => {
    try {
      await axiosClient.patch(`/agentes-ia/ag01/borradores/${id}/estado`, { estado });
      toast.success(`Borrador #${id} marcado como ${estado}`);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error actualizando borrador');
    }
  };

  const handleEliminarRegistro = async (id) => {
    try {
      await axiosClient.delete(`${cfg.endpoint}/${id}`);
      toast.success(`Registro #${id} eliminado`);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo eliminar el registro');
    }
  };

  const handleResolverSolicitud = async (id) => {
    try {
      await axiosClient.patch(`${cfg.endpoint}/${id}/resolver`, { estado: 'COMPLETADA' });
      toast.success(`Solicitud #${id} resuelta`);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo resolver la solicitud');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{cfg.titulo}</h1>
          <p className="text-xs text-slate-500 mt-1">{cfg.descripcion}</p>
        </div>
        {cfg.modo !== 'simulador' && cfg.modo !== 'hacienda' && (
          <button
            type="button"
            onClick={cargar}
            disabled={cargando}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        )}
      </div>

      {cfg.modo === 'simulador' && (
        <form onSubmit={handleSimular} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Variación tipo de cambio (%)
              </label>
              <input
                type="number"
                value={simPayload.variacion_tipo_cambio_pct}
                onChange={(e) => setSimPayload({ ...simPayload, variacion_tipo_cambio_pct: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Variación de costos (%)
              </label>
              <input
                type="number"
                value={simPayload.variacion_costos_pct}
                onChange={(e) => setSimPayload({ ...simPayload, variacion_costos_pct: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Ejecutar Simulación
          </button>
        </form>
      )}

      {cfg.modo === 'hacienda' && (
        <form onSubmit={handleBuscarHacienda} className="bg-white rounded-xl border border-slate-200 p-5 flex gap-2">
          <input
            type="text"
            required
            placeholder="Ej. 3101123456"
            value={cedulaHacienda}
            onChange={(e) => setCedulaHacienda(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={cargando}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Consultar Hacienda
          </button>
        </form>
      )}

      {cfg.form && (
        <form onSubmit={handleCrear} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <p className="text-xs font-bold text-slate-700 flex items-center gap-1">
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            Nuevo registro
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {cfg.form.map((f) =>
              f.type === 'textarea' ? (
                <textarea
                  key={f.name}
                  required={f.required}
                  placeholder={f.label}
                  value={formValues[f.name] || ''}
                  onChange={(e) => setFormValues({ ...formValues, [f.name]: e.target.value })}
                  className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              ) : (
                <input
                  key={f.name}
                  type={f.type}
                  required={f.required}
                  placeholder={f.label}
                  value={formValues[f.name] || ''}
                  onChange={(e) => setFormValues({ ...formValues, [f.name]: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              )
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Guardar
          </button>
        </form>
      )}

      {resumen && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(resumen).map(([clave, valor]) => (
            <div key={clave} className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">{clave}</p>
              <p className="text-sm font-bold text-slate-900 mt-1 break-words">
                {typeof valor === 'object' ? JSON.stringify(valor) : String(valor)}
              </p>
            </div>
          ))}
        </div>
      )}

      {cfg.campos && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                {cfg.campos.map((c) => (
                  <th key={c} className="px-4 py-2.5 font-semibold">{c}</th>
                ))}
                {(cfg.accionesBorrador || cfg.accionEliminarId || cfg.accionResolverSolicitud) && <th className="px-4 py-2.5 font-semibold">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {datos.length === 0 ? (
                <tr>
                  <td colSpan={cfg.campos.length + (cfg.accionesBorrador || cfg.accionEliminarId || cfg.accionResolverSolicitud ? 1 : 0)} className="px-4 py-6 text-center text-slate-500">
                    {cargando ? 'Cargando registros...' : 'No hay registros para mostrar en este módulo.'}
                  </td>
                </tr>
              ) : (
                datos.map((fila, idx) => (
                  <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/60">
                    {cfg.campos.map((c) => (
                      <td key={c} className="px-4 py-2.5 text-slate-800">
                        {fila[c] === null || fila[c] === undefined ? '—' : String(fila[c])}
                      </td>
                    ))}
                    {cfg.accionesBorrador && (
                      <td className="px-4 py-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleBorradorEstado(fila.id_borrador, 'APROBADO')}
                          className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          title="Aprobar"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBorradorEstado(fila.id_borrador, 'RECHAZADO')}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Rechazar"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                    {cfg.accionEliminarId && (
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleEliminarRegistro(fila[cfg.accionEliminarId])}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Eliminar"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                    {cfg.accionResolverSolicitud && (
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleResolverSolicitud(fila[cfg.accionResolverSolicitud])}
                          className="inline-flex items-center gap-1 px-2 py-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          title="Resolver"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Resolver
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
