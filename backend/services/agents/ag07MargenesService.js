'use strict';

const { Op } = require('sequelize');
const {
  Empresa,
  ItemCatalogo,
  AlertaAnomalia,
  Venta,
  MovimientoInventario,
} = require('../../models');
const { logAccess } = require('../../utils/auditLogger');
const { cargarMemoriaAgente, consultarModelo, registrarEjecucion } = require('./shared/iaModeloService');

const AG07 = Object.freeze({
  numero: 7,
  codigo: 'AG-07',
  nombre: 'Analista Ejecutivo de Márgenes y Fugas',
  es_chatbot: false,
  roles_permitidos: ['Administrador', 'Colaborador', 'Auditor'],
  proposito: 'Genera un diagnóstico ejecutivo de ventas, variaciones de CPP, márgenes y alertas con acciones priorizadas.',
  proteccion_datos: 'Opera exclusivamente sobre agregados numéricos sin PII.',
});

function calcularVariacionCpp(valores) {
  const limpios = valores.map((valor) => Number(valor)).filter((valor) => Number.isFinite(valor) && valor > 0);
  if (limpios.length < 2) return 0;
  const inicial = limpios[0];
  const final = limpios[limpios.length - 1];
  return Number((((final - inicial) / inicial) * 100).toFixed(2));
}

async function analizarMargenes({ id_empresa }) {
  const empresa = await Empresa.findByPk(id_empresa, {
    attributes: ['umbral_alerta_margen', 'moneda_base'],
  });
  const umbral = Number(empresa?.umbral_alerta_margen) || 15;

  const ahora = new Date();
  const inicioMes = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const desdeCpp = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [items, alertasAbiertas, totalVentas, sumaMargenes, conteoVentas, movimientos] = await Promise.all([
    ItemCatalogo.findAll({
      where: { id_empresa, activo: true },
      attributes: [
        'id_item',
        'sku',
        'nombre',
        'precio_venta_actual',
        'costo_promedio_ponderado',
        'stock_actual',
        'dias_cobertura_estimados',
        'tipo_item',
      ],
      limit: 300,
    }),
    AlertaAnomalia.count({ where: { id_empresa, estado: 'ABIERTA' } }),
    Venta.sum('total_venta', { where: { id_empresa, fecha_venta: { [Op.gte]: inicioMes } } }),
    Venta.sum('porcentaje_margen', { where: { id_empresa, fecha_venta: { [Op.gte]: inicioMes } } }),
    Venta.count({ where: { id_empresa, fecha_venta: { [Op.gte]: inicioMes } } }),
    MovimientoInventario.findAll({
      where: { fecha_movimiento: { [Op.gte]: desdeCpp } },
      attributes: ['id_item', 'costo_unitario_historico', 'fecha_movimiento'],
      order: [['fecha_movimiento', 'ASC']],
      limit: 1000,
    }),
  ]);

  const margenPromedioVentas = conteoVentas > 0 ? Number(sumaMargenes || 0) / conteoVentas : 0;

  const idsItems = new Set(items.map((item) => item.id_item));
  const costosPorItem = new Map();
  for (const movimiento of movimientos) {
    if (!idsItems.has(movimiento.id_item)) continue;
    if (!costosPorItem.has(movimiento.id_item)) costosPorItem.set(movimiento.id_item, []);
    costosPorItem.get(movimiento.id_item).push(movimiento.costo_unitario_historico);
  }

  const rentabilidad = items
    .map((item) => {
      const precio = Number(item.precio_venta_actual);
      const cpp = Number(item.costo_promedio_ponderado);
      return {
        sku: item.sku,
        nombre: item.nombre,
        margen_pct: precio > 0 ? Number((((precio - cpp) / precio) * 100).toFixed(2)) : 0,
        stock: Number(item.stock_actual),
      };
    })
    .sort((a, b) => a.margen_pct - b.margen_pct);

  const bajoMargen = rentabilidad.filter((item) => item.margen_pct < umbral).slice(0, 5);

  const variacionesCpp = items
    .map((item) => ({
      sku: item.sku,
      nombre: item.nombre,
      variacion_pct: calcularVariacionCpp(costosPorItem.get(item.id_item) || []),
    }))
    .filter((item) => item.variacion_pct !== 0)
    .sort((a, b) => Math.abs(b.variacion_pct) - Math.abs(a.variacion_pct))
    .slice(0, 5);

  const runwayCritico = items
    .filter((item) => item.tipo_item !== 'SERVICIO' && Number(item.dias_cobertura_estimados) < 7)
    .map((item) => ({
      sku: item.sku,
      nombre: item.nombre,
      dias_cobertura: Number(item.dias_cobertura_estimados),
    }))
    .slice(0, 5);

  const datos = {
    fecha_referencia: ahora.toISOString().slice(0, 10),
    umbral_margen_pct: umbral,
    ventas_mes: Number(totalVentas || 0),
    margen_promedio_ventas_pct: Number(margenPromedioVentas || 0),
    items_analizados: items.length,
    alertas_abiertas: Number(alertasAbiertas || 0),
    productos_menos_rentables: bajoMargen,
    variaciones_cpp: variacionesCpp,
    runway_critico: runwayCritico,
    moneda_base: empresa?.moneda_base || 'CRC',
  };

  const principal = variacionesCpp[0];
  const fallback = [
    `Diagnóstico ejecutivo ${datos.fecha_referencia}: ventas del mes ${datos.moneda_base} ${datos.ventas_mes.toFixed(2)},`,
    `margen promedio de ventas ${datos.margen_promedio_ventas_pct.toFixed(2)}%.`,
    `${bajoMargen.length} productos bajo el umbral de ${umbral}% y ${alertasAbiertas} alertas abiertas.`,
    principal
      ? `Variación CPP más relevante: ${principal.nombre} (${principal.variacion_pct}%).`
      : 'Sin variaciones de CPP en los últimos 30 días.',
    `Prioridad 1: revisar ${bajoMargen[0]?.nombre || 'ítems con margen bajo'}; prioridad 2: atender runway crítico (${runwayCritico.length} ítems).`,
  ].join(' ');

  return { datos, fallback };
}

async function ejecutarDiagnostico({ id_empresa, id_usuario = null }) {
  const inicio = Date.now();
  const { datos, fallback } = await analizarMargenes({ id_empresa });

  const historial =
    typeof cargarMemoriaAgente === 'function'
      ? await cargarMemoriaAgente({ id_empresa, id_usuario, numero_agente: AG07.numero })
      : [];
  const respuesta = await consultarModelo({
    sistema: `Eres ${AG07.nombre} (${AG07.codigo}) de MargenVivoCR. ${AG07.proposito} Responde en español, de forma ejecutiva y priorizada, sin inventar datos.`,
    usuario: JSON.stringify(datos),
    historial,
    fallback,
  });

  const estado_ejecucion = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';

  await registrarEjecucion({
    id_empresa,
    id_usuario,
    numero_agente: AG07.numero,
    nombre_agente: AG07.nombre,
    proveedor_modelo: respuesta.proveedor,
    resumen_entrada: {
      fecha: datos.fecha_referencia,
      ventas_mes: datos.ventas_mes,
      alertas_abiertas: datos.alertas_abiertas,
    },
    resumen_salida: { diagnostico: respuesta.texto, estado_ejecucion },
    tokens_consumidos: respuesta.tokens,
    estado_ejecucion,
  });

  await logAccess({
    id_empresa,
    id_usuario,
    tipo_evento: 'AG07_DIAGNOSTICO_EJECUTIVO',
    detalle_cambio: {
      codigo_agente: AG07.codigo,
      alertas_abiertas: datos.alertas_abiertas,
      items_bajo_margen: datos.productos_menos_rentables.length,
    },
  });

  return {
    numero_agente: AG07.numero,
    codigo_agente: AG07.codigo,
    es_chatbot: AG07.es_chatbot,
    proveedor_modelo: respuesta.proveedor,
    diagnostico: respuesta.texto,
    datos,
    tokens_consumidos: respuesta.tokens,
    latencia_ms: Date.now() - inicio,
    estado_ejecucion,
  };
}

module.exports = { AG07, analizarMargenes, calcularVariacionCpp, ejecutarDiagnostico };
