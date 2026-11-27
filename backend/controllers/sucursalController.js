'use strict';

const { Sucursal } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const sucursales = await Sucursal.findAll({
      where: { id_empresa: req.user.id_empresa },
      order: [['nombre', 'ASC']],
    });
    return res.status(200).json(sucursales);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const { codigo_sucursal, nombre, ubicacion, activa = true } = req.body;
    if (!codigo_sucursal || !nombre) {
      return res.status(400).json({ error: 'codigo_sucursal y nombre son obligatorios' });
    }
    const nueva = await Sucursal.create({
      id_empresa: req.user.id_empresa,
      codigo_sucursal,
      nombre,
      ubicacion: ubicacion || null,
      activa,
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const sucursal = await Sucursal.findOne({
      where: { id_sucursal: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!sucursal) return res.status(404).json({ error: 'Sucursal no encontrada' });

    const { codigo_sucursal, nombre, ubicacion, activa } = req.body;
    await sucursal.update({ codigo_sucursal, nombre, ubicacion, activa });
    return res.status(200).json(sucursal);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
