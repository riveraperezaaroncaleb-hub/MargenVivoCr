'use strict';

const { UsuarioRol, Usuario, Rol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.usuario_id) where.usuario_id = req.query.usuario_id;
    if (req.query.rol_id) where.rol_id = req.query.rol_id;
    const asignaciones = await UsuarioRol.findAll({
      where,
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'email'] },
        { model: Rol, as: 'rol', attributes: ['id', 'nombre'] },
      ],
    });
    return res.status(200).json(asignaciones);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.assign = async (req, res) => {
  try {
    const { usuario_id, rol_id } = req.body;
    if (!usuario_id || !rol_id) {
      return res.status(400).json({ error: 'usuario_id y rol_id son obligatorios' });
    }
    const asignacion = await UsuarioRol.create({ usuario_id, rol_id });
    return res.status(201).json(asignacion);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const asignacion = await UsuarioRol.findByPk(req.params.id);
    if (!asignacion) return res.status(404).json({ error: 'Asignación usuario-rol no encontrada' });
    await asignacion.destroy();
    return res.status(200).json({ message: 'Rol removido del usuario correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
