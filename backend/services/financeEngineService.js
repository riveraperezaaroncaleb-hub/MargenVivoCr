'use strict';

const { Op } = require('sequelize');
const sequelize = require('../config/database');
const { obtenerTipoCambioHoy } = require('./bccrService');
const {
  Empresa,
  ItemCatalogo,
  MovimientoInventario,
  CompraProveedor,
  DetalleCompra,
  Venta,
  DetalleVenta,
  CategoriaOperativa,
  GastoOperativo,
  AlertaAnomalia,
  Tercero,
  TurnoCaja,
} = require('../models');

/**
 * Procesa compra: crea CompraProveedor + DetalleCompra, recalcula CPP,
 * actualiza stock, registra MovimientoInventario y alerta compresión de margen.
 */
async function procesarCompra({
  id_empresa,
  id_usuario,
  id_proveedor,
  numero_factura,
  clave_numerica_hacienda = null,
  fecha_emision = new Date().toISOString().slice(0, 10),
  moneda = 'CRC',
  tipo_cambio = null,
  impuestos = 0,
  costos_adicionales = 0,
  origen_registro = 'MANUAL',
  url_respaldo_archivo = null,
  lineas = [],
}) {
  return sequelize.transaction(async (t) => {
    const empresa = await Empresa.findByPk(id_empresa, { transaction: t });
    if (!empresa) throw new Error('Empresa no encontrada');

    const proveedor = await Tercero.findOne({
      where: { id_tercero: id_proveedor, id_empresa },
      transaction: t,
    });
    if (!proveedor) throw new Error('Proveedor no encontrado');
    if (proveedor.estado && proveedor.estado !== 'ACTIVO') throw new Error('El proveedor está inactivo');

    let tc = 1;
    if (moneda === 'USD') {
      if (tipo_cambio && Number(tipo_cambio) > 0) {
        tc = Number(tipo_cambio);
      } else {
        const ind = await obtenerTipoCambioHoy(id_empresa);
        const tcVenta = Number(ind.tipo_cambio_venta);
        if (!Number.isFinite(tcVenta) || tcVenta <= 0) {
          throw new Error('No hay tipo de cambio BCCR disponible. Registre el tipo de cambio manualmente.');
        }
        tc = tcVenta;
      }
    }

    let subtotal = 0;
    const costosAdicionalesNum = Math.max(0, Number(costos_adicionales) || 0);
    // pre-calc subtotal for proration
    const subtotalLineas = lineas.reduce((acc, l) => acc + (Number(l.cantidad) * Number(l.costo_unitario_compra ?? l.costo_unitario)), 0);

    const compra = await CompraProveedor.create(
      {
        id_empresa,
        id_proveedor,
        id_usuario,
        numero_factura,
        clave_numerica_hacienda,
        fecha_emision,
        moneda,
        tipo_cambio_aplicado: tc,
        subtotal: 0,
        impuestos,
        total_compra: 0,
        origen_registro,
        url_respaldo_archivo,
        estado: 'ACTIVA',
      },
      { transaction: t }
    );

    for (const linea of lineas) {
      const item = await ItemCatalogo.findOne({
        where: { id_item: linea.id_item, id_empresa },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!item) throw new Error(`Ítem ${linea.id_item} no encontrado en la empresa`);

      const cant = Number(linea.cantidad);
      const costoUnitarioOriginal = Number(linea.costo_unitario_compra ?? linea.costo_unitario);
      if (!Number.isFinite(cant) || cant <= 0) throw new Error('La cantidad debe ser mayor a 0');
      if (!Number.isFinite(costoUnitarioOriginal) || costoUnitarioOriginal < 0) throw new Error('El costo unitario es inválido');
      const subtotalLinea = cant * costoUnitarioOriginal;
      subtotal += subtotalLinea;
      // Prorrateo de costos adicionales (flete/seguro) al CPP en CRC
      const proporcion = subtotalLineas > 0 ? subtotalLinea / subtotalLineas : (1 / lineas.length);
      const costoAdicionalLineaCrc = (costosAdicionalesNum * tc) * proporcion;
      const costoCrc = (costoUnitarioOriginal * tc) + (costoAdicionalLineaCrc / cant);

      const stockActual = Number(item.stock_actual);
      const cppActual = Number(item.costo_promedio_ponderado);
      const nuevoStock = stockActual + cant;
      const cppNuevo =
        nuevoStock > 0
          ? ((stockActual * cppActual) + (cant * costoCrc)) / nuevoStock
          : costoCrc;

      await DetalleCompra.create(
        {
          id_compra: compra.id_compra,
          id_item: item.id_item,
          cantidad: cant,
          costo_unitario_compra: costoUnitarioOriginal,
          subtotal_linea: subtotalLinea,
        },
        { transaction: t }
      );

      await item.update(
        {
          stock_actual: nuevoStock,
          costo_promedio_ponderado: cppNuevo,
        },
        { transaction: t }
      );

      await MovimientoInventario.create(
        {
          id_item: item.id_item,
          id_usuario,
          tipo_movimiento: 'ENTRADA',
          cantidad: cant,
          stock_anterior: stockActual,
          stock_resultante: nuevoStock,
          costo_unitario_historico: costoCrc,
          motivo_auditoria: `Compra factura ${numero_factura}`,
          fecha_movimiento: new Date(),
        },
        { transaction: t }
      );

      const precioVenta = Number(item.precio_venta_actual);
      if (precioVenta > 0) {
        const margenPct = ((precioVenta - cppNuevo) / precioVenta) * 100;
        if (margenPct < Number(empresa.umbral_alerta_margen)) {
          await AlertaAnomalia.create(
            {
              id_empresa,
              id_item: item.id_item,
              tipo_alerta: 'MARGEN',
              severidad: margenPct < 5 ? 'CRITICA' : 'ALTA',
              impacto_economico_estimado: Math.max(0, (cppNuevo - precioVenta) * nuevoStock),
              diagnostico_detalle: `Compresión de margen en ${item.nombre}: ${margenPct.toFixed(2)}% bajo umbral (${empresa.umbral_alerta_margen}%)`,
              estado: 'ABIERTA',
              creada_en: new Date(),
            },
            { transaction: t }
          );
        }
      }
    }

    const totalCompra = subtotal + Number(impuestos) + costosAdicionalesNum;
    await compra.update({ subtotal, total_compra: totalCompra }, { transaction: t });

    return compra;
  });
}

/**
 * Procesa venta bimoneda: obtiene T/C BCCR, valida stock, crea Venta + DetalleVenta con snapshot CPP,
 * calcula margen neto, descuenta stock, registra SALIDA, recalcula runway y genera alertas.
 */
async function procesarVenta({
  id_empresa,
  id_usuario,
  id_cliente = null,
  numero_comprobante = `V-${Date.now()}`,
  turno_caja = null,
  moneda = 'CRC',
  tipo_cambio = null,
  descuento_pct = 0,
  impuestos = 0,
  lineas = [],
}) {
  return sequelize.transaction(async (t) => {
    const empresa = await Empresa.findByPk(id_empresa, { transaction: t });
    if (!empresa) throw new Error('Empresa no encontrada');

    if (id_cliente) {
      const cliente = await Tercero.findOne({
        where: { id_tercero: id_cliente, id_empresa },
        transaction: t,
      });
      if (!cliente) throw new Error('Cliente no encontrado');
      if (cliente.estado && cliente.estado !== 'ACTIVO') throw new Error('El cliente está inactivo');
    }
    if (turno_caja) {
      const turno = await TurnoCaja.findOne({
        where: { id_turno: turno_caja, id_empresa },
        transaction: t,
      });
      if (!turno) throw new Error('Turno de caja no encontrado');
    }

    let tc = 1;
    if (moneda === 'USD') {
      if (tipo_cambio && Number(tipo_cambio) > 0) {
        tc = Number(tipo_cambio);
      } else {
        const indicador = await obtenerTipoCambioHoy(id_empresa);
        const tcCompra = Number(indicador.tipo_cambio_compra);
        if (!Number.isFinite(tcCompra) || tcCompra <= 0) {
          throw new Error('No hay tipo de cambio BCCR disponible. Registre el tipo de cambio manualmente.');
        }
        tc = tcCompra;
      }
    }

    const factorDesc = 1 - Number(descuento_pct) / 100;
    let subtotalCrc = 0;
    let costoTotalCrc = 0;
    const impuestoTotalCrc = Number(impuestos || 0) * tc;
    // subtotal base para prorrateo de impuesto
    const baseSubtotalCrc = lineas.reduce((acc, l) => {
      const itemPrecio = Number(l.precio_unitario) * tc * factorDesc;
      return acc + (Number(l.cantidad) * itemPrecio);
    }, 0);

    const venta = await Venta.create(
      {
        id_empresa,
        id_cliente,
        id_usuario,
        numero_comprobante,
        turno_caja,
        fecha_venta: new Date(),
        moneda,
        tipo_cambio_aplicado: tc,
        subtotal: 0,
        descuento_aplicado_pct: descuento_pct,
        impuestos: Number(impuestos) * tc,
        total_venta: 0,
        costo_total_operativo: 0,
        margen_neto_calculado: 0,
        porcentaje_margen: 0,
        estado: 'ACTIVA',
      },
      { transaction: t }
    );

    for (const linea of lineas) {
      const item = await ItemCatalogo.findOne({
        where: { id_item: linea.id_item, id_empresa },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!item) throw new Error(`Ítem ${linea.id_item} no encontrado`);

      const cant = Number(linea.cantidad);
      if (!Number.isFinite(cant) || cant <= 0) throw new Error('La cantidad debe ser mayor a 0');
      const precioUnitarioCrc = Number(linea.precio_unitario) * tc * factorDesc;
      if (!Number.isFinite(precioUnitarioCrc) || precioUnitarioCrc < 0) throw new Error('Precio unitario inválido');
      const cppMomento = Number(item.costo_promedio_ponderado);
      const stockActual = Number(item.stock_actual);

      if (item.tipo_item !== 'SERVICIO' && stockActual < cant) {
        throw new Error('Stock insuficiente para ' + item.nombre + ' (disponible: ' + stockActual + ')');
      }

      const subtotalLinea = cant * precioUnitarioCrc;
      const costoLinea = cant * cppMomento;
      const margenLinea = subtotalLinea - costoLinea;

      subtotalCrc += subtotalLinea;
      costoTotalCrc += costoLinea;

      await DetalleVenta.create(
        {
          id_venta: venta.id_venta,
          id_item: item.id_item,
          cantidad: cant,
          precio_unitario: precioUnitarioCrc,
          costo_unitario_momento: cppMomento,
          subtotal_linea: subtotalLinea,
          margen_linea: margenLinea,
        },
        { transaction: t }
      );

      if (item.tipo_item !== 'SERVICIO') {
        const nuevoStock = stockActual - cant;
        const consumoDiarioEst = Math.max(cant / 7, 0.1);
        const diasCobertura = Math.floor(nuevoStock / consumoDiarioEst);

        await item.update(
          {
            stock_actual: nuevoStock,
            dias_cobertura_estimados: diasCobertura,
          },
          { transaction: t }
        );

        await MovimientoInventario.create(
          {
            id_item: item.id_item,
            id_usuario,
            tipo_movimiento: 'SALIDA',
            cantidad: cant,
            stock_anterior: stockActual,
            stock_resultante: nuevoStock,
            costo_unitario_historico: cppMomento,
            motivo_auditoria: `Venta comprobante ${numero_comprobante}`,
            fecha_movimiento: new Date(),
          },
          { transaction: t }
        );

        if (diasCobertura < 7) {
          await AlertaAnomalia.create(
            {
              id_empresa,
              id_item: item.id_item,
              id_venta: venta.id_venta,
              tipo_alerta: 'RUNWAY',
              severidad: diasCobertura <= 2 ? 'CRITICA' : 'ALTA',
              impacto_economico_estimado: subtotalLinea,
              diagnostico_detalle: `Runway crítico en ${item.nombre}: ${diasCobertura} días de cobertura`,
              estado: 'ABIERTA',
              creada_en: new Date(),
            },
            { transaction: t }
          );
        }
      }
    }

    const totalVenta = subtotalCrc + impuestoTotalCrc;
    const margenNeto = subtotalCrc - costoTotalCrc;
    const porcentajeMargen = subtotalCrc > 0 ? (margenNeto / subtotalCrc) * 100 : 0;

    await venta.update(
      {
        subtotal: subtotalCrc,
        total_venta: totalVenta,
        costo_total_operativo: costoTotalCrc,
        margen_neto_calculado: margenNeto,
        porcentaje_margen: porcentajeMargen,
      },
      { transaction: t }
    );

    if (porcentajeMargen < Number(empresa.umbral_alerta_margen)) {
      await AlertaAnomalia.create(
        {
          id_empresa,
          id_venta: venta.id_venta,
          tipo_alerta: 'MARGEN',
          severidad: porcentajeMargen < 5 ? 'CRITICA' : 'MEDIA',
          impacto_economico_estimado: Math.max(
            0,
            ((Number(empresa.umbral_alerta_margen) - porcentajeMargen) * subtotalCrc) / 100
          ),
          diagnostico_detalle: `Venta ${numero_comprobante} con margen ${porcentajeMargen.toFixed(2)}% bajo umbral (${empresa.umbral_alerta_margen}%)`,
          estado: 'ABIERTA',
          creada_en: new Date(),
        },
        { transaction: t }
      );
    }

    return venta;
  });
}

/**
 * Evalúa si el gasto supera el presupuesto/umbral de desviación de su CategoriaOperativa
 * y crea automáticamente una AlertaAnomalia tipo FUGA.
 */
async function evaluarAlertaGasto(gasto) {
  const categoria = await CategoriaOperativa.findOne({
    where: { id_categoria: gasto.id_categoria, id_empresa: gasto.id_empresa },
  });
  if (!categoria || Number(categoria.presupuesto_mensual) <= 0) return null;

  const fechaGasto = new Date(gasto.fecha_gasto);
  const inicioStr = new Date(Date.UTC(fechaGasto.getUTCFullYear(), fechaGasto.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);
  const finStr = new Date(Date.UTC(fechaGasto.getUTCFullYear(), fechaGasto.getUTCMonth() + 1, 0))
    .toISOString()
    .slice(0, 10);

  const acumulado = await GastoOperativo.sum('monto', {
    where: {
      id_empresa: gasto.id_empresa,
      id_categoria: gasto.id_categoria,
      fecha_gasto: { [Op.between]: [inicioStr, finStr] },
    },
  });

  const limite = Number(categoria.presupuesto_mensual) * (1 + Number(categoria.umbral_desviacion_pct) / 100);
  if (Number(acumulado) > limite) {
    return AlertaAnomalia.create({
      id_empresa: gasto.id_empresa,
      id_gasto: gasto.id_gasto,
      tipo_alerta: 'FUGA',
      severidad: 'ALTA',
      impacto_economico_estimado: Number(acumulado) - Number(categoria.presupuesto_mensual),
      diagnostico_detalle: `Fuga presupuestaria en ${categoria.nombre}: acumulado ₡${Number(acumulado).toFixed(2)} supera límite ₡${limite.toFixed(2)}`,
      estado: 'ABIERTA',
      creada_en: new Date(),
    });
  }
  return null;
}

/**
 * Regla de gasto atípico: un gasto que supera en más de 25 % el promedio histórico
 * de su categoría (misma empresa, excluyendo el gasto actual) genera una alerta.
 * Se registra como FUGA/ALTA para no requerir cambios de esquema (enum de tipo_alerta).
 */
const UMBRAL_GASTO_ATIPICO_PCT = 25;

function esGastoAtipico(monto, promedioHistorico, umbralPct = UMBRAL_GASTO_ATIPICO_PCT) {
  const montoNum = Number(monto);
  const promedio = Number(promedioHistorico);
  if (!Number.isFinite(montoNum) || !Number.isFinite(promedio) || promedio <= 0) return false;
  return montoNum > promedio * (1 + umbralPct / 100);
}

async function evaluarGastoAtipico(gasto) {
  const where = { id_empresa: gasto.id_empresa, id_categoria: gasto.id_categoria };
  if (gasto.id_gasto) where.id_gasto = { [Op.ne]: gasto.id_gasto };

  const historial = await GastoOperativo.findAll({ where, attributes: ['monto'], raw: true });
  if (!historial.length) return null;

  const promedio = historial.reduce((suma, g) => suma + Number(g.monto), 0) / historial.length;
  if (!esGastoAtipico(gasto.monto, promedio)) return null;

  return AlertaAnomalia.create({
    id_empresa: gasto.id_empresa,
    id_gasto: gasto.id_gasto,
    tipo_alerta: 'FUGA',
    severidad: 'ALTA',
    impacto_economico_estimado: Number(gasto.monto) - promedio,
    diagnostico_detalle: `Gasto atípico: ₡${Number(gasto.monto).toFixed(2)} supera en más de ${UMBRAL_GASTO_ATIPICO_PCT}% el promedio histórico de la categoría ₡${promedio.toFixed(2)}`,
    estado: 'ABIERTA',
    creada_en: new Date(),
  });
}


/**
 * Anula una compra: revierte stock y CPP (recalculo ponderado inverso), registra movimiento AJUSTE y marca ANULADA.
 */
async function anularCompra({ id_empresa, id_usuario, id_compra, motivo = 'Anulación de compra' }) {
  return sequelize.transaction(async (t) => {
    const compra = await CompraProveedor.findOne({
      where: { id_compra, id_empresa },
      include: [{ model: DetalleCompra, as: 'detalles' }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!compra) throw new Error('Compra no encontrada');
    if (compra.estado === 'ANULADA') throw new Error('La compra ya está anulada');

    const tc = Number(compra.tipo_cambio_aplicado) || 1;
    for (const det of (compra.detalles || [])) {
      const item = await ItemCatalogo.findOne({ where: { id_item: det.id_item, id_empresa }, transaction: t, lock: t.LOCK.UPDATE });
      if (!item) throw new Error('Ítem de la compra no encontrado');

      const cant = Number(det.cantidad);
      const costoCrc = Number(det.costo_unitario_compra) * tc;
      const stockActual = Number(item.stock_actual);
      const cppActual = Number(item.costo_promedio_ponderado);
      const nuevoStock = stockActual - cant;
      if (nuevoStock < -0.0001) {
        throw new Error('No se puede anular la compra: el stock de ' + item.nombre + ' quedaria negativo (hay salidas posteriores)');
      }
      const stockFinal = Math.max(0, nuevoStock);
      const cppNuevo = stockFinal > 0 ? ((stockActual * cppActual) - (cant * costoCrc)) / stockFinal : 0;

      await item.update({ stock_actual: stockFinal, costo_promedio_ponderado: Math.max(0, cppNuevo) }, { transaction: t });
      await MovimientoInventario.create({
        id_item: item.id_item,
        id_usuario,
        tipo_movimiento: 'AJUSTE',
        cantidad: cant,
        stock_anterior: stockActual,
        stock_resultante: stockFinal,
        costo_unitario_historico: costoCrc,
        motivo_auditoria: 'Anulacion compra ' + compra.numero_factura + ': ' + String(motivo).slice(0, 180),
        fecha_movimiento: new Date(),
      }, { transaction: t });
    }

    await compra.update({ estado: 'ANULADA', anulada_en: new Date(), motivo_anulacion: String(motivo).slice(0, 255) }, { transaction: t });
    // Re-evaluar margenes por cambio de CPP
    for (const det of (compra.detalles || [])) {
      await reevaluarMargenItem({ id_empresa, id_item: det.id_item }).catch(() => null);
    }
    return compra;
  });
}

/**
 * Anula una venta: devuelve stock (recalculo CPP ponderado), registra movimiento AJUSTE y marca ANULADA.
 */
async function anularVenta({ id_empresa, id_usuario, id_venta, motivo = 'Anulación de venta' }) {
  return sequelize.transaction(async (t) => {
    const venta = await Venta.findOne({
      where: { id_venta, id_empresa },
      include: [{ model: DetalleVenta, as: 'detalles' }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!venta) throw new Error('Venta no encontrada');
    if (venta.estado === 'ANULADA') throw new Error('La venta ya está anulada');

    for (const det of (venta.detalles || [])) {
      const item = await ItemCatalogo.findOne({ where: { id_item: det.id_item, id_empresa }, transaction: t, lock: t.LOCK.UPDATE });
      if (!item) throw new Error('Ítem de la venta no encontrado');

      const cant = Number(det.cantidad);
      const stockActual = Number(item.stock_actual);
      const cppActual = Number(item.costo_promedio_ponderado);
      const costoMomento = Number(det.costo_unitario_momento) || cppActual;
      const nuevoStock = stockActual + cant;
      // Reintegrar al inventario al costo historico de la venta (reversa CPP)
      const cppNuevo = nuevoStock > 0 ? ((stockActual * cppActual) + (cant * costoMomento)) / nuevoStock : cppActual;
      const consumoDiarioEst = Math.max(cant / 7, 0.1);
      const diasCobertura = item.tipo_item !== 'SERVICIO' ? Math.floor(nuevoStock / consumoDiarioEst) : item.dias_cobertura_estimados;

      if (item.tipo_item !== 'SERVICIO') {
        await item.update({ stock_actual: nuevoStock, costo_promedio_ponderado: cppNuevo, dias_cobertura_estimados: diasCobertura }, { transaction: t });
        await MovimientoInventario.create({
          id_item: item.id_item,
          id_usuario,
          tipo_movimiento: 'AJUSTE',
          cantidad: cant,
          stock_anterior: stockActual,
          stock_resultante: nuevoStock,
          costo_unitario_historico: costoMomento,
          motivo_auditoria: 'Anulacion venta ' + venta.numero_comprobante + ': ' + String(motivo).slice(0, 180),
          fecha_movimiento: new Date(),
        }, { transaction: t });
      }
    }

    await venta.update({ estado: 'ANULADA', anulada_en: new Date(), motivo_anulacion: String(motivo).slice(0, 255) }, { transaction: t });
    return venta;
  });
}


/**
 * Recalcula alerta de compresión de margen para un ítem (punto 4: reproceso al cambiar precio/umbral).
 */
async function reevaluarMargenItem({ id_empresa, id_item }) {
  const [empresa, item] = await Promise.all([
    Empresa.findByPk(id_empresa),
    ItemCatalogo.findOne({ where: { id_item, id_empresa } }),
  ]);
  if (!empresa || !item) return null;
  const precioVenta = Number(item.precio_venta_actual);
  const cpp = Number(item.costo_promedio_ponderado);
  if (!(precioVenta > 0)) return null;
  const margenPct = ((precioVenta - cpp) / precioVenta) * 100;
  const umbral = Number(empresa.umbral_alerta_margen);
  // cerrar alertas de margen abiertas del item si ya cumple
  if (margenPct >= umbral) {
    await AlertaAnomalia.update(
      { estado: 'RESUELTA', resuelta_en: new Date(), justificacion_resolucion: 'Margen normalizado automáticamente por cambio de precio/umbral' },
      { where: { id_empresa, id_item, tipo_alerta: 'MARGEN', estado: 'ABIERTA' } }
    );
    return { margenPct, alerta: null };
  }
  const alerta = await AlertaAnomalia.create({
    id_empresa,
    id_item,
    tipo_alerta: 'MARGEN',
    severidad: margenPct < 5 ? 'CRITICA' : 'ALTA',
    impacto_economico_estimado: Math.max(0, (cpp - precioVenta) * Number(item.stock_actual || 0)),
    diagnostico_detalle: 'Compresión de margen en ' + item.nombre + ': ' + margenPct.toFixed(2) + '% bajo umbral (' + umbral + '%)',
    estado: 'ABIERTA',
    creada_en: new Date(),
  });
  return { margenPct, alerta };
}

async function reevaluarMargenesEmpresa({ id_empresa }) {
  const items = await ItemCatalogo.findAll({ where: { id_empresa, activo: true }, attributes: ['id_item'] });
  for (const it of items) {
    await reevaluarMargenItem({ id_empresa, id_item: it.id_item });
  }
}

module.exports = {
  procesarCompra,
  procesarVenta,
  anularCompra,
  anularVenta,
  reevaluarMargenItem,
  reevaluarMargenesEmpresa,
  evaluarAlertaGasto,
  evaluarGastoAtipico,
  esGastoAtipico,
  UMBRAL_GASTO_ATIPICO_PCT,
};
