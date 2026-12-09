'use strict';

const { Venta, DetalleVenta, Tercero, ItemCatalogo, TurnoCaja } = require('../models');
const { procesarVenta, anularVenta } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const includeVenta = (id_empresa) => [
  { model: Tercero, as: 'cliente', where: { id_empresa }, required: false, attributes: ['id_tercero', 'nombre_legal'] },
  { model: DetalleVenta, as: 'detalles', include: [{ model: ItemCatalogo, as: 'item', where: { id_empresa }, attributes: ['id_item', 'sku', 'nombre'] }] },
];

exports.listar = async (req, res) => {
  try {
    const ventas = await Venta.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: includeVenta(req.user.id_empresa),
      order: [['fecha_venta', 'DESC']],
    });
    return res.status(200).json(ventas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtener = async (req, res) => {
  try {
    const venta = await Venta.findOne({
      where: { id_venta: req.params.id, id_empresa: req.user.id_empresa },
      include: includeVenta(req.user.id_empresa),
    });
    if (!venta) return res.status(404).json({ error: 'Venta no encontrada' });
    return res.status(200).json(venta);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { id_cliente, numero_comprobante, turno_caja, moneda = 'CRC', tipo_cambio, descuento_pct, descuento_aplicado_pct, impuestos = 0, lineas, items } = req.body;
    const detalle = Array.isArray(lineas) ? lineas : items;
    if (!Array.isArray(detalle) || detalle.length === 0) {
      return res.status(400).json({ error: 'lineas es obligatorio y debe contener al menos 1 ítem' });
    }
    if (id_cliente) {
      const cliente = await Tercero.findOne({ where: { id_tercero: id_cliente, id_empresa: req.user.id_empresa } });
      if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    if (turno_caja) {
      const turno = await TurnoCaja.findOne({ where: { id_turno: turno_caja, id_empresa: req.user.id_empresa } });
      if (!turno) return res.status(404).json({ error: 'Turno de caja no encontrado' });
    }
    const venta = await procesarVenta({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      id_cliente,
      numero_comprobante,
      turno_caja,
      moneda,
      tipo_cambio,
      descuento_pct: descuento_pct ?? descuento_aplicado_pct ?? 0,
      impuestos,
      lineas: detalle,
    });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'VENTA_CREADA', req, detalle_cambio: { id_venta: venta.id_venta, total: venta.total_venta, moneda: venta.moneda } });
    return res.status(201).json(venta);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const venta = await Venta.findOne({ where: { id_venta: req.params.id, id_empresa: req.user.id_empresa } });
    if (!venta) return res.status(404).json({ error: 'Venta no encontrada' });

    const permitidos = ['numero_comprobante', 'turno_caja', 'id_cliente', 'fecha_venta'];
    const cambios = {};
    for (const k of permitidos) {
      if (req.body[k] !== undefined) cambios[k] = req.body[k];
    }
    if (cambios.id_cliente) {
      const cliente = await Tercero.findOne({ where: { id_tercero: cambios.id_cliente, id_empresa: req.user.id_empresa } });
      if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    if (cambios.turno_caja) {
      const turno = await TurnoCaja.findOne({ where: { id_turno: cambios.turno_caja, id_empresa: req.user.id_empresa } });
      if (!turno) return res.status(404).json({ error: 'Turno de caja no encontrado' });
    }
    await venta.update(cambios);
    const actualizada = await Venta.findOne({ where: { id_venta: venta.id_venta, id_empresa: req.user.id_empresa }, include: includeVenta(req.user.id_empresa) });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'VENTA_ACTUALIZADA', req, detalle_cambio: { id_venta: venta.id_venta, campos: Object.keys(cambios) } });
    return res.status(200).json(actualizada);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const motivo = (req.body && req.body.motivo) || req.query.motivo || 'Anulación solicitada por usuario';
    const venta = await anularVenta({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      id_venta: req.params.id,
      motivo,
    });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'VENTA_ANULADA', req, detalle_cambio: { id_venta: venta.id_venta, motivo } });
    return res.status(200).json({ message: 'Venta anulada', venta });
  } catch (err) {
    if (err.message && (err.message.includes('no encontrada') || err.message.includes('ya está anulada') || err.message.includes('No se puede anular'))) {
      return res.status(400).json({ error: err.message });
    }
    return handleSequelizeError(res, err);
  }
};
