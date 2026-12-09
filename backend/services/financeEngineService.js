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

function debeAlertarRunwayPreventivo(diasCobertura, tiempoEntregaDias) {
  const cobertura = Number(diasCobertura);
  const leadTime = Number(tiempoEntregaDias);
  if (!Number.isFinite(cobertura)) return false;
  if (Number.isFinite(leadTime) && leadTime > 0) return cobertura < leadTime;
  return cobertura < 7;
}

async function obtenerTiempoEntregaDiasParaItem(id_item, transaction) {
  const detalle = await DetalleCompra.findOne({
    where: { id_item },
    include: [
      {
        model: CompraProveedor,
        as: 'compra',
        attributes: ['id_compra', 'id_proveedor', 'fecha_emision'],
        include: [{ model: Tercero, as: 'proveedor', attributes: ['id_tercero', 'tiempo_entrega_dias'] }],
      },
    ],
    order: [['id_detalle_compra', 'DESC']],
    transaction,
  });
  return Number(detalle?.compra?.proveedor?.tiempo_entrega_dias || 0);
}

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
      const costoCrc = costoUnitarioOriginal * tc;
      const subtotalLinea = cant * costoUnitarioOriginal;
      subtotal += subtotalLinea;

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

    const totalCompra = subtotal + Number(impuestos);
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
      const indicador = await obtenerTipoCambioHoy(id_empresa);
      const tcCompra = Number(indicador.tipo_cambio_compra);
      if (!Number.isFinite(tcCompra) || tcCompra <= 0) {
        throw new Error('No hay tipo de cambio BCCR disponible. Registre el tipo de cambio manualmente.');
      }
      tc = tcCompra;
    }

    const factorDesc = 1 - Number(descuento_pct) / 100;
    let subtotalCrc = 0;
    let costoTotalCrc = 0;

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
      const precioUnitarioCrc = Number(linea.precio_unitario) * tc * factorDesc;
      const cppMomento = Number(item.costo_promedio_ponderado);
      const stockActual = Number(item.stock_actual);

      if (item.tipo_item !== 'SERVICIO' && stockActual < cant) {
        throw new Error(`Stock insuficiente para ${item.nombre} (disponible: ${stockActual})`);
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

        const tiempoEntregaDias = await obtenerTiempoEntregaDiasParaItem(item.id_item, t);
        if (debeAlertarRunwayPreventivo(diasCobertura, tiempoEntregaDias)) {
          await AlertaAnomalia.create(
            {
              id_empresa,
              id_item: item.id_item,
              id_venta: venta.id_venta,
              tipo_alerta: 'RUNWAY',
              severidad: diasCobertura <= 2 ? 'CRITICA' : 'ALTA',
              impacto_economico_estimado: subtotalLinea,
              diagnostico_detalle: `Runway preventivo en ${item.nombre}: ${diasCobertura} días de cobertura, menor que tiempo de entrega del proveedor (${tiempoEntregaDias} días)`,
              estado: 'ABIERTA',
              creada_en: new Date(),
            },
            { transaction: t }
          );
        }
      }
    }

    const totalVenta = subtotalCrc + Number(impuestos) * tc;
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

module.exports = {
  procesarCompra,
  procesarVenta,
  evaluarAlertaGasto,
  evaluarGastoAtipico,
  esGastoAtipico,
  UMBRAL_GASTO_ATIPICO_PCT,
  debeAlertarRunwayPreventivo,
  obtenerTiempoEntregaDiasParaItem,
};
