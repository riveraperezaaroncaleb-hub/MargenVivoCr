'use strict';

const { BitacoraAuditoriaAcceso } = require('../models');

/**
 * Registra eventos de acceso y cambios en bitacora_auditoria_accesos (Ley 8968 / OWASP A09).
 */
async function logAccess({ id_empresa = null, id_usuario = null, tipo_evento, req, detalle_cambio = null }) {
  try {
    await BitacoraAuditoriaAcceso.create({
      id_empresa,
      id_usuario,
      tipo_evento,
      ip_origen: req ? req.ip : null,
      detalle_cambio,
      ocurrido_en: new Date(),
    });
  } catch {
    // No interrumpir el flujo principal si falla el registro de auditoría
  }
}

module.exports = { logAccess };
