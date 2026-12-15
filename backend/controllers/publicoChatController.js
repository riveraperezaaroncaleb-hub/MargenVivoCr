'use strict';

const { procesarPreguntaPublica, limpiarEstadosChatPublico } = require('../services/publicoChatService');

async function responderChatPublico(req, res) {
  try {
    const { status, body } = await procesarPreguntaPublica({
      ipRaw: req.ip || req.headers['x-forwarded-for'] || 'unknown',
      sesionRaw: req.body?.sesionId || req.get('X-Session-Id') || '',
      preguntaRaw: req.body?.pregunta,
      historialRaw: req.body?.historial,
    });
    return res.status(status).json(body);
  } catch (err) {
    const status = err.status === 503 ? 503 : err.status === 504 ? 504 : 502;
    return res.status(status).json({
      error:
        status === 503
          ? 'El asistente no está disponible en este momento porque falta configurar la clave de IA.'
          : 'No pude conectar con el asistente en este momento. Intenta de nuevo en unos segundos.',
      codigo: err.code || 'IA_NO_DISPONIBLE',
    });
  }
}

module.exports = {
  responderChatPublico,
  limpiarVentanasRateLimit: limpiarEstadosChatPublico,
};
