'use strict';

const { BitacoraAuditoriaAcceso, Empresa, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.empresa_id) where.empresa_id = req.query.empresa_id;
    if (req.query.usuario_id) where.usuario_id = req.query.usuario_id;
    if (req.query.resultado) where.resultado = req.query.resultado;
    const registros = await BitacoraAuditoriaAcceso.findAll({
      where,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id', 'nombre'] },
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'email'] },
      ],
      order: [['created_at', 'DESC']],
    });
    return res.status(200).json(registros);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const registro = await BitacoraAuditoriaAcceso.findByPk(req.params.id);
    if (!registro) return res.status(404).json({ error: 'Registro de auditoría no encontrado' });
    return res.status(200).json(registro);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { empresa_id, usuario_id, accion, recurso, resultado, ip_origen, user_agent, detalle } = req.body;
    if (!accion || !recurso || !resultado) {
      return res.status(400).json({ error: 'accion, recurso y resultado son obligatorios' });
    }
    const nuevo = await BitacoraAuditoriaAcceso.create({
      empresa_id,
      usuario_id,
      accion,
      recurso,
      resultado,
      ip_origen: ip_origen || req.ip,
      user_agent: user_agent || req.get('user-agent'),
      detalle,
    });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
