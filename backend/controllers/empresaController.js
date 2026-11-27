'use strict';

const { Empresa } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.activo !== undefined) where.activo = req.query.activo === 'true';
    const empresas = await Empresa.findAll({ where, order: [['id', 'ASC']] });
    return res.status(200).json(empresas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    return res.status(200).json(empresa);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { nombre, cedula_juridica, codigo_actividad_cabys, moneda_base, activo } = req.body;
    if (!nombre || !cedula_juridica) {
      return res.status(400).json({ error: 'nombre y cedula_juridica son obligatorios' });
    }
    const nueva = await Empresa.create({
      nombre,
      cedula_juridica,
      codigo_actividad_cabys,
      moneda_base,
      activo,
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    const { nombre, cedula_juridica, codigo_actividad_cabys, moneda_base, activo } = req.body;
    await empresa.update({ nombre, cedula_juridica, codigo_actividad_cabys, moneda_base, activo });
    return res.status(200).json(empresa);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    await empresa.destroy();
    return res.status(200).json({ message: 'Empresa eliminada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
