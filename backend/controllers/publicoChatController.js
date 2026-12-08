'use strict';

const {
  verificarLimitePorIp,
  responderChatPublico,
} = require('../services/publicoChatService');

function extraerIpCliente(req) {
  const forwarded = req.get && req.get('X-Forwarded-For');
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return req.ip || (req.connection && req.connection.remoteAddress) || 'desconocida';
}

exports.rateLimitPublicoChat = (req, res, next) => {
  const ip = extraerIpCliente(req);
  const estado = verificarLimitePorIp(ip);

  if (!estado.permitido) {
    return res.status(429).json({
      error: 'Hiciste muchas preguntas, espera un minuto',
    });
  }

  return next();
};

exports.chatPublico = async (req, res) => {
  try {
    const body = req.body || {};
    const pregunta = body.pregunta !== undefined ? body.pregunta : body.mensaje;
    const session_id = body.session_id || (req.get && req.get('X-Session-Id')) || null;

    const resultado = await responderChatPublico({
      pregunta,
      historial: body.historial,
      session_id,
    });

    return res.status(200).json(resultado);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    if (err.code === 'IA_API_KEY_FALTANTE') {
      return res.status(503).json({ error: 'Servicio de IA no disponible temporalmente' });
    }
    return res.status(500).json({ error: 'Error al procesar la consulta pública' });
  }
};
