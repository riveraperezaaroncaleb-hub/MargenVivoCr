



'use strict';

const axios = require('axios');

const HACIENDA_URL = 'https://api.hacienda.go.cr/fe/ae';
const HACIENDA_TIMEOUT_MS = 6000;

/**
 * Consulta información tributaria en Hacienda CR por identificación sin bloquear registros manuales.
 */
async function consultarContribuyente(identificacion) {
  const idLimpia = String(identificacion || '').replace(/[\s-]/g, '');
  if (!/^\d{9,12}$/.test(idLimpia)) {
    return {
      validado: false,
      validado_hacienda: false,
      mensaje: 'Identificación inválida (debe contener entre 9 y 12 dígitos)',
    };
  }

  try {
    const { data } = await axios.get(HACIENDA_URL, {
      params: { identificacion: idLimpia },
      timeout: HACIENDA_TIMEOUT_MS,
    });

    const actividadPrincipal =
      Array.isArray(data?.actividades) && data.actividades.length > 0
        ? data.actividades[0].descripcion
        : null;

    return {
      validado: true,
      validado_hacienda: true,
      identificacion: idLimpia,
      nombre_legal: data?.nombre || null,
      estado_tributario: data?.situacion?.estado || null,
      actividad_hacienda: actividadPrincipal,
      ultima_consulta_atv: new Date(),
    };
  } catch (err) {
    const es404 = err.response && err.response.status === 404;
    const esTimeout = err.code === 'ECONNABORTED';
    return {
      validado: false,
      validado_hacienda: false,
      identificacion: idLimpia,
      ultima_consulta_atv: new Date(),
      codigo_http: es404 ? 404 : esTimeout ? 504 : 502,
      mensaje: es404
        ? 'Contribuyente no encontrado en Hacienda CR'
        : esTimeout
          ? 'Tiempo de espera agotado al consultar Hacienda CR'
          : 'No fue posible validar en Hacienda CR; puede continuar manualmente',
    };
  }
}

module.exports = { consultarContribuyente };
