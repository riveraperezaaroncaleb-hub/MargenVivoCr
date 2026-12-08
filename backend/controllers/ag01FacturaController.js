'use strict';

const { BorradorFactura } = require('../models');
const { procesarFactura } = require('../services/agents/ag01FacturaService');
const { handleSequelizeError } = require('../utils/handleError');

exports.extraer = async (req, res) => {
  try {
    const resultado = await procesarFactura({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      texto_factura: req.body.texto_factura,
      archivo_base64: req.body.archivo_base64 || null,
      nombre_archivo: req.body.nombre_archivo || null,
      tipo_mime: req.body.tipo_mime || null,
      emisor: req.body.emisor || null,
      crear_borrador: req.body.crear_borrador !== false,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return handleSequelizeError(res, err);
  }
};

exports.listarBorradores = async (req, res) => {
  try {
    const borradores = await BorradorFactura.findAll({
      where: { id_empresa: req.user.id_empresa },
      order: [['fecha_creacion', 'DESC']],
      limit: 50,
    });
    return res.status(200).json(borradores);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizarEstadoBorrador = async (req, res) => {
  try {
    const { estado } = req.body || {};
    if (!['APROBADO', 'RECHAZADO'].includes(estado)) {
      return res.status(400).json({ error: 'estado inválido (APROBADO o RECHAZADO)' });
    }
    const borrador = await BorradorFactura.findOne({
      where: { id_borrador: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!borrador) {
      return res.status(404).json({ error: 'Borrador de factura no encontrado' });
    }
    await borrador.update({ estado });
    return res.status(200).json(borrador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
