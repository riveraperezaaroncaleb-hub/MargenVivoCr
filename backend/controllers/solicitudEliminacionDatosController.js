'use strict';

const { SolicitudEliminacionDatos, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.usuario_id) where.usuario_id = req.query.usuario_id;
    if (req.query.estado) where.estado = req.query.estado;
    const solicitudes = await SolicitudEliminacionDatos.findAll({
      where,
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'email'] },
        { model: Usuario, as: 'resolutor', attributes: ['id', 'nombre'] },
      ],
      order: [['fecha_solicitud', 'DESC']],
    });
    return res.status(200).json(solicitudes);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const solicitud = await SolicitudEliminacionDatos.findByPk(req.params.id);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud de eliminación no encontrada' });
    return res.status(200).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { usuario_id, motivo } = req.body;
    if (!usuario_id || !motivo) {
      return res.status(400).json({ error: 'usuario_id y motivo son obligatorios' });
    }
    const nueva = await SolicitudEliminacionDatos.create({
      usuario_id,
      motivo,
      estado: 'PENDIENTE',
      fecha_solicitud: new Date(),
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.resolve = async (req, res) => {
  try {
    const solicitud = await SolicitudEliminacionDatos.findByPk(req.params.id);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud de eliminación no encontrada' });
    const { estado, resuelto_por, observaciones } = req.body;
    if (!estado) return res.status(400).json({ error: 'estado es obligatorio' });
    await solicitud.update({
      estado,
      resuelto_por,
      observaciones,
      fecha_resolucion: new Date(),
    });
    return res.status(200).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
