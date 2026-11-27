'use strict';

const { PoliticaMargenCabys, Empresa } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.empresa_id) where.empresa_id = req.query.empresa_id;
    if (req.query.codigo_cabys) where.codigo_cabys = req.query.codigo_cabys;
    const politicas = await PoliticaMargenCabys.findAll({
      where,
      include: [{ model: Empresa, as: 'empresa', attributes: ['id', 'nombre'] }],
      order: [['id', 'ASC']],
    });
    return res.status(200).json(politicas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id, {
      include: [{ model: Empresa, as: 'empresa', attributes: ['id', 'nombre'] }],
    });
    if (!politica) return res.status(404).json({ error: 'Política de margen CABYS no encontrada' });
    return res.status(200).json(politica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const {
      empresa_id,
      codigo_cabys,
      descripcion_cabys,
      margen_minimo_pct,
      margen_objetivo_pct,
      iva_pct,
      activo,
    } = req.body;
    if (!empresa_id || !codigo_cabys || margen_minimo_pct === undefined || margen_objetivo_pct === undefined) {
      return res.status(400).json({
        error: 'empresa_id, codigo_cabys, margen_minimo_pct y margen_objetivo_pct son obligatorios',
      });
    }
    const nueva = await PoliticaMargenCabys.create({
      empresa_id,
      codigo_cabys,
      descripcion_cabys,
      margen_minimo_pct,
      margen_objetivo_pct,
      iva_pct,
      activo,
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id);
    if (!politica) return res.status(404).json({ error: 'Política de margen CABYS no encontrada' });
    const { codigo_cabys, descripcion_cabys, margen_minimo_pct, margen_objetivo_pct, iva_pct, activo } = req.body;
    await politica.update({
      codigo_cabys,
      descripcion_cabys,
      margen_minimo_pct,
      margen_objetivo_pct,
      iva_pct,
      activo,
    });
    return res.status(200).json(politica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id);
    if (!politica) return res.status(404).json({ error: 'Política de margen CABYS no encontrada' });
    await politica.destroy();
    return res.status(200).json({ message: 'Política de margen CABYS eliminada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
