'use strict';

const sequelize = require('../config/database');
const { version } = require('../package.json');

const TIMEOUT_BD_MS = 3000;

/** Rechaza la promesa si no responde antes de `ms` milisegundos. */
function conTimeout(promesa, ms) {
  let temporizador;
  const limite = new Promise((_, reject) => {
    temporizador = setTimeout(() => reject(new Error('Tiempo de espera agotado')), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

/**
 * GET /api/health
 * 200 -> servidor y base de datos operativos.
 * 503 -> servidor activo pero la base de datos no responde (estado degradado).
 * No expone credenciales, hosts ni mensajes internos de error.
 */
exports.healthCheck = async (_req, res) => {
  const base = {
    servicio: 'margenvivo-api',
    version,
    entorno: process.env.NODE_ENV || 'development',
    uptime_s: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  try {
    await conTimeout(sequelize.authenticate(), TIMEOUT_BD_MS);
    return res.status(200).json({ ...base, status: 'ok', database: 'up' });
  } catch {
    return res.status(503).json({ ...base, status: 'degraded', database: 'down' });
  }
};
