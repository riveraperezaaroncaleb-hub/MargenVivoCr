'use strict';

const { CompraProveedor, DetalleCompra, Tercero, ItemCatalogo } = require('../models');
const { procesarCompra } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const compras = await CompraProveedor.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: [
        { model: Tercero, as: 'proveedor', attributes: ['id_tercero', 'nombre_legal', 'identificacion'] },
        {
          model: DetalleCompra,
          as: 'detalles',
          include: [{ model: ItemCatalogo, as: 'item', attributes: ['id_item', 'sku', 'nombre'] }],
        },
      ],
      order: [['fecha_emision', 'DESC']],
    });
    return res.status(200).json(compras);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      id_proveedor,
      numero_factura,
      clave_numerica_hacienda,
      fecha_emision,
      moneda = 'CRC',
      tipo_cambio,
      tipo_cambio_aplicado,
      impuestos = 0,
      origen_registro = 'MANUAL',
      url_respaldo_archivo,
      lineas,
      items,
    } = req.body;

    const detalle = Array.isArray(lineas) ? lineas : items;
    if (!id_proveedor || !numero_factura || !Array.isArray(detalle) || detalle.length === 0) {
      return res.status(400).json({ error: 'id_proveedor, numero_factura y lineas son obligatorios' });
    }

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
      origen_registro,
      url_respaldo_archivo,
      lineas: detalle,
    });

    return res.status(201).json(compra);
  } catch (err) {
    if (err.message && err.message.includes('no encontrado')) {
      return res.status(404).json({ error: err.message });
    }
    return handleSequelizeError(res, err);
  }
};
