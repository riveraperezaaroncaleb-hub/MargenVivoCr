'use strict';

const { IndicadorEconomico } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.codigo_bccr) where.codigo_bccr = req.query.codigo_bccr;
    if (req.query.fecha) where.fecha = req.query.fecha;
    const indicadores = await IndicadorEconomico.findAll({
      where,
      order: [['fecha', 'DESC']],
    });
    return res.status(200).json(indicadores);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id);
    if (!indicador) return res.status(404).json({ error: 'Indicador económico no encontrado' });
    return res.status(200).json(indicador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { codigo_bccr, nombre, fecha, valor, unidad } = req.body;
    if (!codigo_bccr || !nombre || !fecha || valor === undefined) {
      return res.status(400).json({ error: 'codigo_bccr, nombre, fecha y valor son obligatorios' });
    }
    const nuevo = await IndicadorEconomico.create({ codigo_bccr, nombre, fecha, valor, unidad });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id);
    if (!indicador) return res.status(404).json({ error: 'Indicador económico no encontrado' });
    const { codigo_bccr, nombre, fecha, valor, unidad } = req.body;
    await indicador.update({ codigo_bccr, nombre, fecha, valor, unidad });
    return res.status(200).json(indicador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id);
    if (!indicador) return res.status(404).json({ error: 'Indicador económico no encontrado' });
    await indicador.destroy();
    return res.status(200).json({ message: 'Indicador económico eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
