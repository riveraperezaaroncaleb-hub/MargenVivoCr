'use strict';

const { BitacoraAuditoriaAcceso, Empresa, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (esAdmin(req)) {
      if (req.query.id_empresa) where.id_empresa = Number(req.query.id_empresa);
    } else {
      where.id_empresa = req.user.id_empresa;
    }
    if (req.query.id_usuario) where.id_usuario = Number(req.query.id_usuario);
    if (req.query.tipo_evento) where.tipo_evento = req.query.tipo_evento;

    const limite = Math.min(Math.max(Number(req.query.limite) || 100, 1), 500);

    const eventos = await BitacoraAuditoriaAcceso.findAll({
      where,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial'] },
        { model: Usuario, as: 'usuario', attributes: ['id_usuario', 'nombre_completo', 'correo'] },
      ],
      order: [['ocurrido_en', 'DESC']],
      limit: limite,
    });

    return res.status(200).json(eventos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const evento = await BitacoraAuditoriaAcceso.findByPk(req.params.id, {
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial'] },
        { model: Usuario, as: 'usuario', attributes: ['id_usuario', 'nombre_completo', 'correo'] },
      ],
    });

    if (!evento) return res.status(404).json({ error: 'Evento de auditoría no encontrado' });

    if (!esAdmin(req) && Number(evento.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    return res.status(200).json(evento);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { id_empresa, id_usuario, tipo_evento, ip_origen, detalle_cambio } = req.body;

    if (!tipo_evento || typeof tipo_evento !== 'string' || tipo_evento.length > 80) {
      return res.status(400).json({ error: 'tipo_evento es obligatorio y debe tener máximo 80 caracteres' });
    }

    const evento = await BitacoraAuditoriaAcceso.create({
      id_empresa: id_empresa !== undefined ? Number(id_empresa) : Number(req.user.id_empresa),
      id_usuario: id_usuario !== undefined ? Number(id_usuario) : Number(req.user.id_usuario),
      tipo_evento,
      ip_origen: ip_origen || req.ip || null,
      detalle_cambio: detalle_cambio || null,
      ocurrido_en: new Date(),
    });

    return res.status(201).json(evento);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
