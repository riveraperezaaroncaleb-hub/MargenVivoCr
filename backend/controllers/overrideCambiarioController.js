'use strict';

const crypto = require('crypto');
const { OverrideCambiario, IndicadorEconomico } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const lista = await OverrideCambiario.findAll({
      where: { id_empresa: req.user.id_empresa },
      include: [
        {
          model: IndicadorEconomico,
          as: 'indicador',
          where: { id_empresa: req.user.id_empresa },
          attributes: ['id_indicador', 'fecha_referencia', 'fuente'],
        },
      ],
      order: [['creado_en', 'DESC']],
    });
    return res.status(200).json(lista);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { id_indicador, tc_override_venta, motivo, url_respaldo = null } = req.body;
    if (!id_indicador || tc_override_venta === undefined || !motivo) {
      return res.status(400).json({ error: 'id_indicador, tc_override_venta y motivo son obligatorios' });
    }

    const indicador = await IndicadorEconomico.findOne({
      where: { id_indicador, id_empresa: req.user.id_empresa },
    });
    if (!indicador) return res.status(404).json({ error: 'Indicador económico no encontrado' });

    const tcOficial = Number(indicador.tipo_cambio_venta);
    const tcOverride = Number(tc_override_venta);
    if (!Number.isFinite(tcOverride) || tcOverride <= 0) {
      return res.status(400).json({ error: 'tc_override_venta debe ser un número positivo' });
    }

    const diferencialCrc = tcOverride - tcOficial;
    const ahora = new Date();
    const payloadHash = `${id_indicador}|${req.user.id_empresa}|${req.user.id_usuario}|${tcOficial}|${tcOverride}|${motivo}|${ahora.toISOString()}`;
    const hash_sha256 = crypto.createHash('sha256').update(payloadHash).digest('hex');

    const nuevo = await OverrideCambiario.create({
      id_indicador,
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tc_oficial_venta: tcOficial,
      tc_override_venta: tcOverride,
      diferencial_crc: diferencialCrc,
      motivo,
      url_respaldo,
      hash_sha256,
      creado_en: ahora,
    });

    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
