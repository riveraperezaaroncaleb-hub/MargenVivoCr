'use strict';

const { AlertaAnomalia, ItemCatalogo } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.estado) where.estado = req.query.estado;
    const alertas = await AlertaAnomalia.findAll({
      where,
      include: [
        {
          model: ItemCatalogo,
          as: 'item',
          where: { id_empresa: req.user.id_empresa },
          required: false,
          attributes: ['id_item', 'sku', 'nombre'],
        },
      ],
      order: [['creada_en', 'DESC']],
    });
    return res.status(200).json(alertas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.resolver = async (req, res) => {
  try {
    const alerta = await AlertaAnomalia.findOne({
      where: { id_alerta: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!alerta) return res.status(404).json({ error: 'Alerta no encontrada' });

    const { estado = 'RESUELTA', justificacion_cierre } = req.body;
    if (!justificacion_cierre) {
      return res.status(400).json({ error: 'justificacion_cierre es obligatoria' });
    }

    await alerta.update({
      estado,
      justificacion_cierre,
      resuelta_por: req.user.id_usuario,
      resuelta_en: new Date(),
    });
    return res.status(200).json(alerta);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
