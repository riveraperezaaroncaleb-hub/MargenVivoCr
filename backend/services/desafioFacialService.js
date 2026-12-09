'use strict';

const crypto = require('crypto');

const DESAFIO_TTL_MS = 60 * 1000;

const desafios = new Map();

function crearDesafioFacial({ correo = null } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiraEn = Date.now() + DESAFIO_TTL_MS;
  desafios.set(token, {
    correo: correo ? String(correo).trim().toLowerCase() : null,
    expiraEn,
    usado: false,
  });
  return { desafio: token, expira_en: new Date(expiraEn).toISOString(), ttl_segundos: DESAFIO_TTL_MS / 1000 };
}

function estadoDesafioFacial(token) {
  if (!token || typeof token !== 'string') return { valido: false, motivo: 'SIN_DESAFIO' };
  const registro = desafios.get(token);
  if (!registro) return { valido: false, motivo: 'SIN_DESAFIO' };
  if (registro.usado) return { valido: false, motivo: 'DESAFIO_USADO' };
  if (Date.now() >= registro.expiraEn) {
    desafios.delete(token);
    return { valido: false, motivo: 'DESAFIO_EXPIRADO' };
  }
  return { valido: true, motivo: null, correo: registro.correo };
}

function consumirDesafioFacial(token, correo = null) {
  const estado = estadoDesafioFacial(token);
  if (!estado.valido) return estado;
  if (estado.correo && correo && estado.correo !== String(correo).trim().toLowerCase()) {
    return { valido: false, motivo: 'CORREO_NO_COINCIDE' };
  }
  const registro = desafios.get(token);
  registro.usado = true;
  desafios.set(token, registro);
  return { valido: true, motivo: null };
}

function limpiarDesafiosFaciales() {
  desafios.clear();
}

module.exports = {
  DESAFIO_TTL_MS,
  crearDesafioFacial,
  estadoDesafioFacial,
  consumirDesafioFacial,
  limpiarDesafiosFaciales,
};
