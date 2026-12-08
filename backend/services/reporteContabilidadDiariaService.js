'use strict';

const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const { montoEnCrc } = require('../utils/moneyUtils');
const {
  Empresa,
  Rol,
  Venta,
  CompraProveedor,
  GastoOperativo,
  MovimientoInventario,
  ItemCatalogo,
  Tercero,
  CategoriaOperativa,
  Usuario,
} = require('../models');
const { consultarModelo } = require('./agents/shared/iaModeloService');

function inicioDia(fecha = new Date()) {
  const d = new Date(fecha);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function finDia(fecha = new Date()) {
  const d = new Date(fecha);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

function formatearFecha(fecha) {
  return new Date(fecha).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function fechaSolo(fecha = new Date()) {
  return new Date(fecha).toISOString().slice(0, 10);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function obtenerRoles() {
  try {
    const roles = await Rol.findAll({
      attributes: ['nombre_rol', 'descripcion', 'nivel_acceso'],
      order: [['nivel_acceso', 'DESC']],
    });
    if (roles.length) {
      return roles.map((r) => ({
        nombre: r.nombre_rol,
        descripcion: r.descripcion || '',
        nivel_acceso: r.nivel_acceso,
      }));
    }
  } catch (_) {}
  return [
    { nombre: 'Administrador', descripcion: 'Acceso total operativo', nivel_acceso: 100 },
    { nombre: 'Colaborador', descripcion: 'Operacion diaria', nivel_acceso: 50 },
    { nombre: 'Auditor', descripcion: 'Lectura y auditoria', nivel_acceso: 40 },
    { nombre: 'Cliente', descripcion: 'Acceso limitado', nivel_acceso: 10 },
  ];
}

async function recolectarContabilidadDia({ id_empresa, desde, hasta }) {
  const whereFechaVenta = { id_empresa, fecha_venta: { [Op.between]: [fechaSolo(desde), fechaSolo(hasta)] }, [Op.or]: [{ estado: 'ACTIVA' }, { estado: null }] };
  const whereFechaCompra = { id_empresa, fecha_compra: { [Op.between]: [fechaSolo(desde), fechaSolo(hasta)] }, [Op.or]: [{ estado: 'ACTIVA' }, { estado: null }] };
  const whereFechaGasto = { id_empresa, fecha_gasto: { [Op.between]: [fechaSolo(desde), fechaSolo(hasta)] }, [Op.or]: [{ estado: 'ACTIVO' }, { estado: null }] };
  const whereMov = { fecha_movimiento: { [Op.between]: [desde, hasta] } };

  const [ventas, compras, gastos, movimientosEmpresa] = await Promise.all([
    Venta.findAll({
      where: whereFechaVenta,
      include: [
        { model: Tercero, as: 'cliente', attributes: ['nombre_comercial', 'identificacion'] },
        { model: ItemCatalogo, as: 'item', attributes: ['nombre', 'sku'] },
      ],
      order: [['fecha_venta', 'DESC']],
      limit: 200,
    }).catch(() => []),
    CompraProveedor.findAll({
      where: whereFechaCompra,
      include: [
        { model: Tercero, as: 'proveedor', attributes: ['nombre_comercial', 'identificacion'] },
      ],
      order: [['fecha_compra', 'DESC']],
      limit: 200,
    }).catch(() => []),
    GastoOperativo.findAll({
      where: whereFechaGasto,
      include: [
        { model: CategoriaOperativa, as: 'categoria', attributes: ['nombre'] },
      ],
      order: [['fecha_gasto', 'DESC']],
      limit: 200,
    }).catch(() => []),
    MovimientoInventario.findAll({
      where: whereMov,
      include: [
        { model: ItemCatalogo, as: 'item', attributes: ['nombre', 'sku', 'id_empresa'], where: { id_empresa }, required: true },
      ],
      order: [['fecha_movimiento', 'DESC']],
      limit: 200,
    }).catch(() => []),
  ]);

  const conv = (monto, moneda, tc) => { const v = montoEnCrc(monto, moneda, tc); return v === null ? 0 : v; };
  const totalVentas = ventas.reduce((a, v) => a + conv(v.total_venta, v.moneda, v.tipo_cambio_aplicado), 0);
  const totalCompras = compras.reduce((a, c) => a + conv(c.total_compra, c.moneda, c.tipo_cambio_aplicado), 0);
  const totalGastos = gastos.reduce((a, g) => a + conv(g.monto, g.moneda, 1), 0);
  const utilidadBrutaEstimada = totalVentas - totalCompras - totalGastos;

  return {
    resumen: {
      fecha: fechaSolo(desde),
      cantidad_ventas: ventas.length,
      total_ventas: totalVentas,
      cantidad_compras: compras.length,
      total_compras: totalCompras,
      cantidad_gastos: gastos.length,
      total_gastos: totalGastos,
      utilidad_bruta_estimada: utilidadBrutaEstimada,
      cantidad_movimientos_inventario: movimientosEmpresa.length,
      nota_moneda: 'Totales normalizados a CRC (USD convertido con tipo de cambio aplicado).',
    },
    ventas: ventas.map((v) => ({
      id: v.id_venta,
      fecha: v.fecha_venta,
      cliente: v.cliente ? v.cliente.nombre_legal : 'N/D',
      item: v.item ? `${v.item.sku} - ${v.item.nombre}` : 'N/D',
      cantidad: num(v.cantidad),
      total: num(v.total_venta),
      moneda: v.moneda || 'CRC',
      estado: v.estado,
    })),
    compras: compras.map((c) => ({
      id: c.id_compra,
      fecha: c.fecha_compra,
      proveedor: c.proveedor ? c.proveedor.nombre_legal : 'N/D',
      numero_factura: c.numero_factura_proveedor,
      total: num(c.total_compra),
      moneda: c.moneda || 'CRC',
      estado: c.estado,
    })),
    gastos: gastos.map((g) => ({
      id: g.id_gasto,
      fecha: g.fecha_gasto,
      categoria: g.categoria ? g.categoria.nombre : 'N/D',
      descripcion: g.descripcion || '',
      monto: num(g.monto),
      moneda: g.moneda || 'CRC',
      estado: g.estado,
    })),
    movimientos_inventario: movimientosEmpresa.map((m) => ({
      id: m.id_movimiento,
      fecha: formatearFecha(m.fecha_movimiento),
      tipo: m.tipo_movimiento,
      item: m.item ? `${m.item.sku} - ${m.item.nombre}` : 'N/D',
      cantidad: num(m.cantidad),
      referencia: m.referencia_documento || '',
    })),
  };
}

function construirReporteBase({ empresa, generadoEn, desde, hasta, datos, seccionesPorRol, proveedor, estadoIa }) {
  const r = datos.resumen;
  const lineas = [];
  lineas.push('# Reporte diario de contabilidad');
  lineas.push('');
  lineas.push(`- **Empresa:** ${empresa ? (empresa.nombre_comercial || empresa.razon_social || `ID ${empresa.id_empresa}`) : 'N/D'}`);
  lineas.push(`- **Generado en:** ${formatearFecha(generadoEn)}`);
  lineas.push(`- **Periodo:** ${fechaSolo(desde)} (UTC)`);
  lineas.push(`- **Proveedor IA:** ${proveedor || 'N/D'}`);
  lineas.push(`- **Estado IA:** ${estadoIa || 'N/D'}`);
  lineas.push('');
  lineas.push('## Resumen del día');
  lineas.push('');
  lineas.push(`| Concepto | Cantidad | Total |`);
  lineas.push(`|---|---:|---:|`);
  lineas.push(`| Ventas | ${r.cantidad_ventas} | ${r.total_ventas.toFixed(2)} |`);
  lineas.push(`| Compras | ${r.cantidad_compras} | ${r.total_compras.toFixed(2)} |`);
  lineas.push(`| Gastos | ${r.cantidad_gastos} | ${r.total_gastos.toFixed(2)} |`);
  lineas.push(`| **Resultado bruto estimado** |  | **${r.utilidad_bruta_estimada.toFixed(2)}** |`);
  lineas.push(`| Movimientos de inventario | ${r.cantidad_movimientos_inventario} |  |`);
  lineas.push('');
  lineas.push('## Detalle de ventas');
  lineas.push('');
  if (!datos.ventas.length) { lineas.push('_Sin ventas registradas en el día._'); } else {
    datos.ventas.forEach((v, i) => { lineas.push(`${i + 1}. [${v.fecha}] ${v.item} | Cliente: ${v.cliente} | Cant: ${v.cantidad} | Total: ${v.total.toFixed(2)} ${v.moneda} | Estado: ${v.estado}`); });
  }
  lineas.push('');
  lineas.push('## Detalle de compras');
  lineas.push('');
  if (!datos.compras.length) { lineas.push('_Sin compras registradas en el día._'); } else {
    datos.compras.forEach((c, i) => { lineas.push(`${i + 1}. [${c.fecha}] ${c.numero_factura || 'S/N'} | Proveedor: ${c.proveedor} | Total: ${c.total.toFixed(2)} ${c.moneda} | Estado: ${c.estado}`); });
  }
  lineas.push('');
  lineas.push('## Detalle de gastos');
  lineas.push('');
  if (!datos.gastos.length) { lineas.push('_Sin gastos registrados en el día._'); } else {
    datos.gastos.forEach((g, i) => { lineas.push(`${i + 1}. [${g.fecha}] ${g.categoria} | ${g.descripcion || 'Sin descripción'} | Monto: ${g.monto.toFixed(2)} ${g.moneda} | Estado: ${g.estado}`); });
  }
  lineas.push('');
  lineas.push('## Movimientos de inventario');
  lineas.push('');
  if (!datos.movimientos_inventario.length) { lineas.push('_Sin movimientos de inventario en el día._'); } else {
    datos.movimientos_inventario.forEach((m, i) => { lineas.push(`${i + 1}. [${m.fecha}] ${m.tipo} | ${m.item} | Cant: ${m.cantidad} | Ref: ${m.referencia}`); });
  }
  lineas.push('');
  lineas.push('## Análisis por rol (IA)');
  lineas.push('');
  lineas.push(seccionesPorRol || '_No se pudo generar el análisis por rol._');
  lineas.push('');
  lineas.push('---');
  lineas.push('_Fin del reporte_');
  return lineas.join('\n');
}

async function generarResumenPorRoles({ empresa, datos, roles, desde, generadoEn }) {
  const payload = {
    empresa: empresa ? { id: empresa.id_empresa, nombre: empresa.nombre_comercial || empresa.razon_social } : null,
    periodo: { fecha: fechaSolo(desde), generado_en: formatearFecha(generadoEn), zona_horaria: 'UTC' },
    resumen: datos.resumen,
    // limitar detalle enviado a IA para no exceder tokens
    ventas: datos.ventas.slice(0, 30),
    compras: datos.compras.slice(0, 30),
    gastos: datos.gastos.slice(0, 30),
    movimientos_inventario: datos.movimientos_inventario.slice(0, 30),
    roles,
  };

  const sistema = [
    'Eres un analista contable y operativo de MargenVivoCR.',
    'Genera un reporte en formato Markdown (usa encabezados ###, listas y negritas; sin emojis).',
    'Debes producir una seccion para CADA rol: Administrador, Colaborador, Auditor y Cliente.',
    'Para cada rol adapta el enfoque:',
    '- Administrador: vision ejecutiva, resultado del dia, riesgos, decisiones recomendadas.',
    '- Colaborador: tareas/operaciones realizadas hoy, puntos operativos a atender.',
    '- Auditor: trazabilidad, consistencia de registros, hallazgos y controles.',
    '- Cliente: resumen informativo limitado y seguro, sin exponer datos sensibles internos (no montos internos detallados ni proveedores).',
    'Si no hay movimientos, indicalo claramente en cada seccion.',
    'No inventes datos. Usa solo la informacion proporcionada.',
    'Formato requerido (usa exactamente estos encabezados):',
    '### ROL: Administrador',
    '...contenido...',
    '### ROL: Colaborador',
    '...contenido...',
    '### ROL: Auditor',
    '...contenido...',
    '### ROL: Cliente',
    '...contenido...',
  ].join(' ');

  const usuario = `Genera el reporte contable diario solicitado con estos datos JSON:\n${JSON.stringify(payload)}`;
  const respuesta = await consultarModelo({ sistema, usuario });
  return {
    texto: respuesta.texto,
    proveedor: respuesta.proveedor,
    estado: respuesta.parcial ? 'PARCIAL' : 'EXITOSA',
  };
}

function extraerSeccionRol(texto, rol) {
  if (!texto) return '';
  const marcas = ['Administrador', 'Colaborador', 'Auditor', 'Cliente'];
  const inicio = new RegExp(`(?:^|\n)#{1,3}\\s*ROL:\\s*${rol}\\s*`, 'i');
  const match = texto.match(inicio);
  if (!match) return '';
  const start = match.index + match[0].length;
  let end = texto.length;
  for (const m of marcas) {
    if (m.toLowerCase() === rol.toLowerCase()) continue;
    const re = new RegExp(`(?:^|\n)#{1,3}\\s*ROL:\\s*${m}\\s*`, 'i');
    const mm = texto.slice(start).match(re);
    if (mm) end = Math.min(end, start + mm.index);
  }
  return texto.slice(start, end).trim();
}

async function generarReporteContabilidadDiario({ id_empresa, fecha = new Date(), guardar = true } = {}) {
  if (!id_empresa) throw new Error('id_empresa es requerido');
  const generadoEn = new Date();
  const base = new Date(fecha);
  const desde = inicioDia(base);
  const hasta = finDia(base);

  const [empresa, roles, datos] = await Promise.all([
    Empresa.findByPk(id_empresa),
    obtenerRoles(),
    recolectarContabilidadDia({ id_empresa, desde, hasta }),
  ]);

  let seccionesPorRol = '';
  let proveedor = 'sin-ia';
  let estadoIa = 'NO_EJECUTADA';

  try {
    const ia = await generarResumenPorRoles({ empresa, datos, roles, desde, generadoEn });
    seccionesPorRol = ia.texto;
    proveedor = ia.proveedor;
    estadoIa = ia.estado;
  } catch (err) {
    proveedor = err && err.proveedor ? err.proveedor : 'deepseek:no-disponible';
    estadoIa = 'FALLIDA';
    const motivo = err && err.message ? err.message : 'Error desconocido';
    seccionesPorRol = [
      'ROL: Administrador',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Colaborador',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Auditor',
      `No se pudo generar el resumen con IA. Motivo: ${motivo}`,
      '',
      'ROL: Cliente',
      'No hay resumen IA disponible en este momento.',
    ].join('\n');
  }

  const contenido = construirReporteBase({
    empresa,
    generadoEn,
    desde,
    hasta,
    datos,
    seccionesPorRol,
    proveedor,
    estadoIa,
  });

  let rutaArchivo = null;
  if (guardar) {
    const dir = path.join(__dirname, '..', 'reports');
    fs.mkdirSync(dir, { recursive: true });
    const nombre = `contabilidad-${id_empresa}-${fechaSolo(desde)}.md`;
    rutaArchivo = path.join(dir, nombre);
    fs.writeFileSync(rutaArchivo, contenido, 'utf8');
  }

  const secciones = {
    Administrador: extraerSeccionRol(seccionesPorRol, 'Administrador'),
    Colaborador: extraerSeccionRol(seccionesPorRol, 'Colaborador'),
    Auditor: extraerSeccionRol(seccionesPorRol, 'Auditor'),
    Cliente: extraerSeccionRol(seccionesPorRol, 'Cliente'),
  };

  return {
    rutaArchivo,
    contenido,
    resumen: datos.resumen,
    secciones_por_rol: secciones,
    fecha: fechaSolo(desde),
    generado_en: generadoEn.toISOString(),
    proveedor_modelo: proveedor,
    estado_ia: estadoIa,
  };
}

module.exports = {
  generarReporteContabilidadDiario,
  recolectarContabilidadDia,
};


