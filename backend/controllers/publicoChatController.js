'use strict';

const { responderChatPublico, verificarLimitePorIp, MENSAJE_NO_DISPONIBLE } = require('../services/publicoChatService');
const { RESPUESTA_SIN_FRAGMENTOS } = require('../services/ragPublicoService');

exports.chat = async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (typeof forwarded === 'string' && forwarded.split(',')[0].trim())
    || req.ip
    || req.socket?.remoteAddress
    || '0.0.0.0';
  const limite = verificarLimitePorIp(ip);
  if (!limite.permitido) {
    return res.status(429).json({ error: 'Hiciste muchas preguntas, espera un minuto' });
  }

  const pregunta = typeof req.body?.pregunta === 'string' ? req.body.pregunta.trim() : '';
  if (!pregunta) {
    return res.status(400).json({ error: 'La pregunta es obligatoria' });
  }
  if (pregunta.length > 300) {
    return res.status(422).json({ error: 'La pregunta no puede superar los 300 caracteres' });
  }

  try {
    const resultado = await responderChatPublico({
      pregunta,
      ip,
      historial: Array.isArray(req.body?.historial) ? req.body.historial : [],
      session_id: typeof req.body?.session_id === 'string' ? req.body.session_id : null,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    if (err?.code === 'IA_API_KEY_FALTANTE') {
      return res.status(503).json({ error: 'Servicio de asistente temporalmente no disponible.' });
    }
    const status = err?.statusCode || 503;
    if (status >= 400 && status < 500) {
      return res.status(status).json({ error: err.message });
    }
    return res.status(503).json({ error: 'No fue posible procesar tu consulta en este momento.' });
  }
};
