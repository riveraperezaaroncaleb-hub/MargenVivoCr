'use strict';

const { Rol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (_req, res) => {
  try {
    const roles = await Rol.findAll({ order: [['id', 'ASC']] });
    return res.status(200).json(roles);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });
    return res.status(200).json(rol);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { nombre, descripcion } = req.body;
    if (!nombre) return res.status(400).json({ error: 'nombre es obligatorio' });
    const nuevo = await Rol.create({ nombre, descripcion });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });
    const { nombre, descripcion } = req.body;
    await rol.update({ nombre, descripcion });
    return res.status(200).json(rol);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });
    await rol.destroy();
    return res.status(200).json({ message: 'Rol eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
