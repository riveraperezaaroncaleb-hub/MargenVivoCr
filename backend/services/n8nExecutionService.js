'use strict';

const { EjecucionN8n } = require('../models');

async function registrarEjecucion({
  id_empresa,
  workflow_codigo,
  nombre_workflow,
  disparador,
  estado = 'EXITOSO',
  latencia_ms = 0,
  resumen_resultado = null,
}) {
  return EjecucionN8n.create({
    id_empresa: id_empresa || null,
    workflow_codigo,
    nombre_workflow,
    disparador: String(disparador).slice(0, 80),
    estado,
    latencia_ms: Math.max(0, Number(latencia_ms) || 0),
    resumen_resultado: resumen_resultado ? JSON.stringify(resumen_resultado) : null,
    ejecutada_en: new Date(),
  });
}

module.exports = { registrarEjecucion };
