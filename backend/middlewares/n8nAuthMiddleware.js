'use strict';

const crypto = require('crypto');
const { logAccess } = require('../utils/auditLogger');

function calcularFirma(rawBody, secreto) {
  return `sha256=${crypto.createHmac('sha256', String(secreto)).update(String(rawBody || '')).digest('hex')}`;
}

function verificarFirma(rawBody, firma, secreto) {
  if (!firma || !secreto) return false;
  const esperada = Buffer.from(calcularFirma(rawBody, secreto));
  const recibida = Buffer.from(String(firma));
  if (esperada.length !== recibida.length) return false;
  return crypto.timingSafeEqual(esperada, recibida);
}

async function authenticateN8n(req, res, next) {
  const secreto = process.env.N8N_WEBHOOK_SECRET;
  const firma = req.get('X-N8N-Signature');
  const rawBody = req.rawBody !== undefined ? req.rawBody : JSON.stringify(req.body || {});

  if (!secreto || !verificarFirma(rawBody, firma, secreto)) {
    await logAccess({
      tipo_evento: 'N8N_AUTH_INVALIDO',
      req,
      detalle_cambio: { ruta: req.originalUrl },
    });
    return res.status(401).json({ error: 'Firma de webhook inválida o ausente' });
  }

  req.n8n = { autenticado: true, workflow_codigo: req.body?.workflow_codigo || null };
  return next();
}

module.exports = { calcularFirma, verificarFirma, authenticateN8n };
