'use strict';

const { Venta, DetalleVenta, Tercero, ItemCatalogo } = require('../models');
const { procesarVenta } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const ventas = await Venta.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: [
        { model: Tercero, as: 'cliente', attributes: ['id_tercero', 'nombre_legal'] },
        {
          model: DetalleVenta,
          as: 'detalles',
          include: [{ model: ItemCatalogo, as: 'item', attributes: ['id_item', 'sku', 'nombre'] }],
        },
      ],
      order: [['fecha_venta', 'DESC']],
    });
    return res.status(200).json(ventas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      id_cliente,
      numero_comprobante,
      turno_caja,
      moneda = 'CRC',
      descuento_pct,
      descuento_aplicado_pct,
      impuestos = 0,
      lineas,
      items,
    } = req.body;

    const detalle = Array.isArray(lineas) ? lineas : items;
    if (!Array.isArray(detalle) || detalle.length === 0) {
      return res.status(400).json({ error: 'lineas es obligatorio y debe contener al menos 1 ítem' });
    }

    const venta = await procesarVenta({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      id_cliente,
      numero_comprobante,
      turno_caja,
      moneda,
      descuento_pct: descuento_pct ?? descuento_aplicado_pct ?? 0,
      impuestos,
      lineas: detalle,
    });

    return res.status(201).json(venta);
  } catch (err) {
    if (err.message && (err.message.includes('Stock insuficiente') || err.message.includes('no encontrado'))) {
      return res.status(400).json({ error: err.message });
    }
    return handleSequelizeError(res, err);
  }
};
