'use strict';

const crypto = require('crypto');
const { logAccess } = require('../utils/auditLogger');

// Ventana máxima (en segundos) entre el X-Timestamp de n8n y la hora del servidor.
const VENTANA_FIRMA_SEGUNDOS = 5 * 60;

// La firma cubre "timestamp.cuerpo": alterar el timestamp invalida la firma.
function calcularFirma(rawBody, secreto, timestamp) {
  const mensaje = `${String(timestamp)}.${String(rawBody || '')}`;
  return `sha256=${crypto.createHmac('sha256', String(secreto)).update(mensaje).digest('hex')}`;
}

function verificarFirma(rawBody, firma, secreto, timestamp) {
  if (!firma || !secreto) return false;
  const esperada = Buffer.from(calcularFirma(rawBody, secreto, timestamp));
  const recibida = Buffer.from(String(firma));
  if (esperada.length !== recibida.length) return false;
  return crypto.timingSafeEqual(esperada, recibida);
}

function timestampConFormato(valor) {
  return typeof valor === 'string' && /^\d{9,11}$/.test(valor);
}

function timestampVencido(valor, ahoraSegundos = Math.floor(Date.now() / 1000)) {
  return Math.abs(ahoraSegundos - Number(valor)) > VENTANA_FIRMA_SEGUNDOS;
}

async function authenticateN8n(req, res, next) {
  const secreto = process.env.N8N_WEBHOOK_SECRET;
  const firma = req.get('X-N8N-Signature');
  const timestamp = req.get('X-Timestamp');
  const rawBody = req.rawBody !== undefined ? req.rawBody : JSON.stringify(req.body || {});

  const rechazar = async (motivo, mensaje) => {
    await logAccess({
      tipo_evento: 'N8N_AUTH_INVALIDO',
      req,
      detalle_cambio: { ruta: req.originalUrl, motivo },
    });
    return res.status(401).json({ error: mensaje });
  };

  if (!secreto) {
    return rechazar('SECRETO_NO_CONFIGURADO', 'Firma de webhook inválida o ausente');
  }
  if (!timestampConFormato(timestamp)) {
    return rechazar('TIMESTAMP_AUSENTE_O_INVALIDO', 'X-Timestamp requerido o inválido');
  }
  if (timestampVencido(timestamp)) {
    return rechazar('TIMESTAMP_VENCIDO', 'Petición vencida: X-Timestamp fuera de la ventana de 5 minutos');
  }
  if (!verificarFirma(rawBody, firma, secreto, timestamp)) {
    return rechazar('FIRMA_INVALIDA', 'Firma de webhook inválida o ausente');
  }

  req.n8n = { autenticado: true, workflow_codigo: req.body?.workflow_codigo || null };
  return next();
}

module.exports = { calcularFirma, verificarFirma, authenticateN8n, VENTANA_FIRMA_SEGUNDOS, timestampVencido };
