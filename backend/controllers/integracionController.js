'use strict';

const crypto = require('crypto');
const { obtenerTipoCambioHoy } = require('../services/bccrService');
const { consultarContribuyente } = require('../services/haciendaService');
const { logAccess } = require('../utils/auditLogger');

exports.bccrHoy = async (req, res) => {
  try {
    const indicador = await obtenerTipoCambioHoy(req.user.id_empresa);
    return res.status(200).json(indicador);
  } catch {
    return res.status(500).json({ error: 'No se pudo consultar el tipo de cambio BCCR' });
  }
};

exports.haciendaContribuyente = async (req, res) => {
  try {
    const identificacionHash = crypto
      .createHash('sha256')
      .update(String(req.params.identificacion))
      .digest('hex');
    await logAccess({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'CONSULTA_HACIENDA',
      req,
      detalle_cambio: { identificacion_hash: identificacionHash },
    });
    const resultado = await consultarContribuyente(req.params.identificacion);
    return res.status(200).json(resultado);
  } catch {
    return res.status(200).json({
      validado: false,
      mensaje: 'Error consultando Hacienda CR; puede continuar manualmente',
    });
  }
};
