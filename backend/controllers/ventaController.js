'use strict';

const { Venta, DetalleVenta, Tercero, ItemCatalogo, TurnoCaja } = require('../models');
const { procesarVenta } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const ventas = await Venta.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: [
        {
          model: Tercero,
          as: 'cliente',
          where: { id_empresa: req.user.id_empresa },
          required: false,
          attributes: ['id_tercero', 'nombre_legal'],
        },
        {
          model: DetalleVenta,
          as: 'detalles',
          include: [
            {
              model: ItemCatalogo,
              as: 'item',
              where: { id_empresa: req.user.id_empresa },
              attributes: ['id_item', 'sku', 'nombre'],
            },
          ],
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

    if (id_cliente) {
      const cliente = await Tercero.findOne({
        where: { id_tercero: id_cliente, id_empresa: req.user.id_empresa },
      });
      if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    if (turno_caja) {
      const turno = await TurnoCaja.findOne({
        where: { id_turno: turno_caja, id_empresa: req.user.id_empresa },
      });
      if (!turno) return res.status(404).json({ error: 'Turno de caja no encontrado' });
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
    return handleSequelizeError(res, err);
  }
};
