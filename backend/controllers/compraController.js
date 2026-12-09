'use strict';

const { CompraProveedor, DetalleCompra, Tercero, ItemCatalogo } = require('../models');
const { procesarCompra, anularCompra, reevaluarMargenItem } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const includeCompra = (id_empresa) => [
  { model: Tercero, as: 'proveedor', where: { id_empresa }, attributes: ['id_tercero', 'nombre_legal'] },
  { model: DetalleCompra, as: 'detalles', include: [{ model: ItemCatalogo, as: 'item', where: { id_empresa }, attributes: ['id_item', 'sku', 'nombre'] }] },
];

exports.listar = async (req, res) => {
  try {
    const compras = await CompraProveedor.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: includeCompra(req.user.id_empresa),
      order: [['fecha_emision', 'DESC']],
    });
    return res.status(200).json(compras);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtener = async (req, res) => {
  try {
    const compra = await CompraProveedor.findOne({
      where: { id_compra: req.params.id, id_empresa: req.user.id_empresa },
      include: includeCompra(req.user.id_empresa),
    });
    if (!compra) return res.status(404).json({ error: 'Compra no encontrada' });
    return res.status(200).json(compra);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { id_proveedor, numero_factura, clave_numerica_hacienda, fecha_emision, moneda = 'CRC', tipo_cambio, tipo_cambio_aplicado, impuestos = 0, costos_adicionales = 0, origen_registro = 'MANUAL', url_respaldo_archivo, lineas, items } = req.body;
    const detalle = Array.isArray(lineas) ? lineas : items;
    if (!id_proveedor || !numero_factura || !Array.isArray(detalle) || detalle.length === 0) {
      return res.status(400).json({ error: 'id_proveedor, numero_factura y lineas son obligatorios' });
    }
    const proveedor = await Tercero.findOne({ where: { id_tercero: id_proveedor, id_empresa: req.user.id_empresa } });
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    if (proveedor.estado && proveedor.estado !== 'ACTIVO') return res.status(400).json({ error: 'El proveedor está inactivo' });

    const facturaDup = await CompraProveedor.findOne({ where: { id_empresa: req.user.id_empresa, id_proveedor, numero_factura: String(numero_factura).trim() } });
    if (facturaDup) return res.status(409).json({ error: 'Ya existe una compra con ese número de factura para este proveedor' });

    const compra = await procesarCompra({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      id_proveedor,
      numero_factura,
      clave_numerica_hacienda,
      fecha_emision,
      moneda,
      tipo_cambio: tipo_cambio ?? tipo_cambio_aplicado,
      impuestos,
      costos_adicionales,
      origen_registro,
      url_respaldo_archivo,
      lineas: detalle,
    });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'COMPRA_CREADA', req, detalle_cambio: { id_compra: compra.id_compra, total: compra.total_compra, moneda: compra.moneda } });
    return res.status(201).json(compra);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const compra = await CompraProveedor.findOne({ where: { id_compra: req.params.id, id_empresa: req.user.id_empresa } });
    if (!compra) return res.status(404).json({ error: 'Compra no encontrada' });

    const permitidos = ['numero_factura', 'clave_numerica_hacienda', 'fecha_emision', 'url_respaldo_archivo', 'id_proveedor'];
    const cambios = {};
    for (const k of permitidos) {
      if (req.body[k] !== undefined) cambios[k] = req.body[k];
    }
    if (cambios.id_proveedor) {
      const proveedor = await Tercero.findOne({ where: { id_tercero: cambios.id_proveedor, id_empresa: req.user.id_empresa } });
      if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    }
    await compra.update(cambios);
    const actualizada = await CompraProveedor.findOne({ where: { id_compra: compra.id_compra, id_empresa: req.user.id_empresa }, include: includeCompra(req.user.id_empresa) });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'COMPRA_ACTUALIZADA', req, detalle_cambio: { id_compra: compra.id_compra, campos: Object.keys(cambios) } });
    return res.status(200).json(actualizada);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const motivo = (req.body && req.body.motivo) || req.query.motivo || 'Anulación solicitada por usuario';
    const compra = await anularCompra({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      id_compra: req.params.id,
      motivo,
    });
    await logAccess({ id_empresa: req.user.id_empresa, id_usuario: req.user.id_usuario, tipo_evento: 'COMPRA_ANULADA', req, detalle_cambio: { id_compra: compra.id_compra, motivo } });
    return res.status(200).json({ message: 'Compra anulada', compra });
  } catch (err) {
    if (err.message && (err.message.includes('no encontrada') || err.message.includes('ya está anulada') || err.message.includes('No se puede anular'))) {
      return res.status(400).json({ error: err.message });
    }
    return handleSequelizeError(res, err);
  }
};
