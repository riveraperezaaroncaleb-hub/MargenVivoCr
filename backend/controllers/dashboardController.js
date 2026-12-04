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

    const [
      totalVentas,
      cantidadVentas,
      promedioMargen,
      totalCompras,
      cantidadCompras,
      totalGastos,
      cantidadGastos,
      itemsActivos,
      itemsBajoCobertura,
      alertasAbiertas,
    ] = await Promise.all([
      Venta.sum('total_venta', { where: { id_empresa: idEmpresa } }),
      Venta.count({ where: { id_empresa: idEmpresa } }),
      Venta.findOne({
        attributes: [[fn('AVG', col('porcentaje_margen')), 'promedio']],
        where: { id_empresa: idEmpresa },
        raw: true,
      }),
      CompraProveedor.sum('total_compra', { where: { id_empresa: idEmpresa } }),
      CompraProveedor.count({ where: { id_empresa: idEmpresa } }),
      GastoOperativo.sum('monto', { where: { id_empresa: idEmpresa } }),
      GastoOperativo.count({ where: { id_empresa: idEmpresa } }),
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

    const datos_financieros = {
      ventas: {
        cantidad: cantidadVentas,
        total: Number(totalVentas || 0),
        margen_promedio_pct: Number(promedioMargen?.promedio || 0),
      },
      compras: { cantidad: cantidadCompras, total: Number(totalCompras || 0) },
      gastos: { cantidad: cantidadGastos, total: Number(totalGastos || 0) },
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
      nota_moneda: 'Los totales suman los montos en la moneda original de cada registro.',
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
