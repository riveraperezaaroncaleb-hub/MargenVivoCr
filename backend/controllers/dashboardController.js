'use strict';

const { Op, fn, col } = require('sequelize');
const {
  Venta,
  CompraProveedor,
  GastoOperativo,
  ItemCatalogo,
  AlertaAnomalia,
  BitacoraAuditoriaAcceso,
} = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { sumarEnCrc } = require('../utils/moneyUtils');

const ROLES_INTERNOS = ['Administrador', 'Colaborador', 'Auditor'];
const ROLES_BITACORA = ['Administrador', 'Auditor'];
const UMBRAL_COBERTURA_DIAS = 7;
const VENTANA_BITACORA_MS = 24 * 60 * 60 * 1000;

/**
 * GET /api/dashboard/resumen
 * - Cliente: sin cifras financieras (datos_financieros: null).
 * - Colaborador y Auditor: agregados financieros de SU empresa.
 * - Administrador: lo anterior más actividad de bitácora de las últimas 24 h (solo su empresa).
 * Todas las consultas filtran por req.user.id_empresa, nunca por parámetros del cliente.
 */
exports.resumen = async (req, res) => {
  try {
    const rol = req.user.rol;

    if (!ROLES_INTERNOS.includes(rol)) {
      return res.status(200).json({
        rol,
        alcance: 'CLIENTE',
        datos_financieros: null,
      });
    }

    const idEmpresa = req.user.id_empresa;
    const desde = new Date(Date.now() - VENTANA_BITACORA_MS);

    const whereVentaActiva = { id_empresa: idEmpresa, [Op.or]: [{ estado: 'ACTIVA' }, { estado: null }] };
    const whereCompraActiva = { id_empresa: idEmpresa, [Op.or]: [{ estado: 'ACTIVA' }, { estado: null }] };
    const whereGastoActivo = { id_empresa: idEmpresa, [Op.or]: [{ estado: 'ACTIVO' }, { estado: null }] };

    const [
      ventasRows,
      cantidadVentas,
      promedioMargen,
      comprasRows,
      cantidadCompras,
      gastosRows,
      cantidadGastos,
      itemsActivos,
      itemsBajoCobertura,
      alertasAbiertas,
    ] = await Promise.all([
      Venta.findAll({ where: whereVentaActiva, attributes: ['total_venta', 'moneda', 'tipo_cambio_aplicado'], raw: true }),
      Venta.count({ where: whereVentaActiva }),
      Venta.findOne({
        attributes: [[fn('AVG', col('porcentaje_margen')), 'promedio']],
        where: whereVentaActiva,
        raw: true,
      }),
      CompraProveedor.findAll({ where: whereCompraActiva, attributes: ['total_compra', 'moneda', 'tipo_cambio_aplicado'], raw: true }),
      CompraProveedor.count({ where: whereCompraActiva }),
      GastoOperativo.findAll({ where: whereGastoActivo, attributes: ['monto', 'moneda'], raw: true }),
      GastoOperativo.count({ where: whereGastoActivo }),
      ItemCatalogo.count({ where: { id_empresa: idEmpresa, activo: true } }),
      ItemCatalogo.count({
        where: {
          id_empresa: idEmpresa,
          activo: true,
          dias_cobertura_estimados: { [Op.lt]: UMBRAL_COBERTURA_DIAS },
        },
      }),
      AlertaAnomalia.count({ where: { id_empresa: idEmpresa, estado: 'ABIERTA' } }),
    ]);

    const ventasCrc = sumarEnCrc(ventasRows, 'total_venta');
    const comprasCrc = sumarEnCrc(comprasRows, 'total_compra');
    const gastosCrc = sumarEnCrc(gastosRows, 'monto');

    const datos_financieros = {
      ventas: {
        cantidad: cantidadVentas,
        total: Number(ventasCrc.total_crc || 0),
        total_crc: Number(ventasCrc.total_crc || 0),
        pendiente_usd_sin_tc: ventasCrc.pendiente_usd_sin_tc,
        margen_promedio_pct: Number(promedioMargen?.promedio || 0),
      },
      compras: { cantidad: cantidadCompras, total: Number(comprasCrc.total_crc || 0), total_crc: Number(comprasCrc.total_crc || 0), pendiente_usd_sin_tc: comprasCrc.pendiente_usd_sin_tc },
      gastos: { cantidad: cantidadGastos, total: Number(gastosCrc.total_crc || 0), total_crc: Number(gastosCrc.total_crc || 0), pendiente_usd_sin_tc: gastosCrc.pendiente_usd_sin_tc },
      inventario: {
        items_activos: itemsActivos,
        items_bajo_cobertura: itemsBajoCobertura,
        umbral_cobertura_dias: UMBRAL_COBERTURA_DIAS,
      },
      alertas_abiertas: alertasAbiertas,
    };

    const respuesta = {
      rol,
      alcance: 'EMPRESA',
      nota_moneda: 'Totales normalizados a CRC. Montos USD se convierten con tipo_cambio_aplicado; si falta TC se reportan en pendiente_usd_sin_tc.',
      datos_financieros,
    };

    if (ROLES_BITACORA.includes(rol)) {
      respuesta.actividad_bitacora_24h = await BitacoraAuditoriaAcceso.count({
        where: { id_empresa: idEmpresa, ocurrido_en: { [Op.gte]: desde } },
      });
    }

    return res.status(200).json(respuesta);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
