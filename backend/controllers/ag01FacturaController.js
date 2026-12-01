'use strict';

const { procesarFactura } = require('../services/agents/ag01FacturaService');
const { handleSequelizeError } = require('../utils/handleError');

exports.extraer = async (req, res) => {
  try {
    const resultado = await procesarFactura({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      texto_factura: req.body.texto_factura,
      nombre_archivo: req.body.nombre_archivo || null,
      tipo_mime: req.body.tipo_mime || null,
      emisor: req.body.emisor || null,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
