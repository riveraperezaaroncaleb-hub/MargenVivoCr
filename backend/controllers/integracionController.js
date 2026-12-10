'use strict';

const crypto = require('crypto');
const { obtenerTipoCambioHoy, obtenerTasaBasicaPasiva } = require('../services/bccrService');
const { obtenerMercadoGlobal } = require('../services/mercadoService');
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

exports.mercadoGlobal = async (_req, res) => {
  try {
    const [mercado, tasaBasicaPasiva] = await Promise.all([
      obtenerMercadoGlobal(),
      obtenerTasaBasicaPasiva().catch(() => null),
    ]);
    return res.status(200).json({ ...mercado, tasa_basica_pasiva: tasaBasicaPasiva });
  } catch {
    return res.status(502).json({ error: 'No se pudo consultar el mercado global en la API externa' });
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
    const status = resultado.validado ? 200 : (resultado.codigo_http || 503);
    return res.status(status).json(resultado);
  } catch {
    return res.status(503).json({
      validado: false,
      mensaje: 'Error consultando Hacienda CR; puede continuar manualmente',
    });
  }
};
