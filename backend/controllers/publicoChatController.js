'use strict';

const { responderChatPublico } = require('../services/ragPublicoService');

exports.chat = async (req, res) => {
  const pregunta = typeof req.body?.pregunta === 'string' ? req.body.pregunta.trim() : '';

  if (!pregunta) {
    return res.status(422).json({ error: 'La pregunta es obligatoria.' });
  }
  if (pregunta.length > 300) {
    return res.status(422).json({ error: 'La pregunta no puede superar los 300 caracteres.' });
  }

  try {
    const resultado = await responderChatPublico({
      pregunta,
      ip: req.ip || req.socket?.remoteAddress || '0.0.0.0',
      historial: Array.isArray(req.body?.historial) ? req.body.historial : [],
    });
    return res.status(200).json(resultado);
  } catch (err) {
    if (err?.code === 'IA_API_KEY_FALTANTE') {
      return res.status(503).json({ error: 'Servicio de asistente temporalmente no disponible.' });
    }
    return res.status(503).json({ error: 'No fue posible procesar tu consulta en este momento.' });
  }
};
