'use strict';

const { ConsentimientoLegal, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.usuario_id) where.usuario_id = req.query.usuario_id;
    if (req.query.tipo_documento) where.tipo_documento = req.query.tipo_documento;
    const lista = await ConsentimientoLegal.findAll({
      where,
      include: [{ model: Usuario, as: 'usuario', attributes: ['id', 'nombre', 'email'] }],
      order: [['fecha_aceptacion', 'DESC']],
    });
    return res.status(200).json(lista);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const item = await ConsentimientoLegal.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Consentimiento legal no encontrado' });
    return res.status(200).json(item);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { usuario_id, tipo_documento, version_documento, aceptado, ip_origen, fecha_aceptacion } = req.body;
    if (!usuario_id || !tipo_documento || !version_documento) {
      return res.status(400).json({ error: 'usuario_id, tipo_documento y version_documento son obligatorios' });
    }
    const nuevo = await ConsentimientoLegal.create({
      usuario_id,
      tipo_documento,
      version_documento,
      aceptado: aceptado !== undefined ? aceptado : true,
      ip_origen: ip_origen || req.ip,
      fecha_aceptacion: fecha_aceptacion || new Date(),
    });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.revoke = async (req, res) => {
  try {
    const item = await ConsentimientoLegal.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Consentimiento legal no encontrado' });
    await item.update({ aceptado: false });
    return res.status(200).json(item);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
