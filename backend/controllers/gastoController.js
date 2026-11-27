'use strict';

const { GastoOperativo, CategoriaOperativa, Tercero } = require('../models');
const { evaluarAlertaGasto } = require('../services/financeEngineService');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const gastos = await GastoOperativo.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: [
        { model: CategoriaOperativa, as: 'categoria', attributes: ['id_categoria', 'nombre'] },
        { model: Tercero, as: 'proveedor', attributes: ['id_tercero', 'nombre_legal'] },
      ],
      order: [['fecha_gasto', 'DESC']],
    });
    return res.status(200).json(gastos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      id_categoria,
      id_proveedor = null,
      descripcion,
      monto,
      moneda = 'CRC',
      fecha_gasto,
      es_recurrente = false,
      url_respaldo_archivo = null,
    } = req.body;

    if (!id_categoria || !descripcion || monto === undefined || !fecha_gasto) {
      return res.status(400).json({ error: 'id_categoria, descripcion, monto y fecha_gasto son obligatorios' });
    }

    const gasto = await GastoOperativo.create({
      id_empresa: req.user.id_empresa,
      id_categoria,
      id_proveedor,
      id_usuario: req.user.id_usuario,
      descripcion,
      monto,
      moneda,
      fecha_gasto,
      es_recurrente,
      url_respaldo_archivo,
    });

    const alerta = await evaluarAlertaGasto(gasto);
    return res.status(201).json({ gasto, alerta_generada: alerta });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
