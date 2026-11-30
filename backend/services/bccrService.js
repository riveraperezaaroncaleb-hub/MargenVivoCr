'use strict';

const axios = require('axios');
const { IndicadorEconomico } = require('../models');

const BCCR_TIMEOUT_MS = 6000;
const DEFAULT_BCCR_URL =
  'https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML';

function formatearFechaBccr(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function extraerValorXml(xmlString) {
  const match = String(xmlString || '').match(/<NUM_VALOR>([\d.,]+)<\/NUM_VALOR>/i);
  if (!match) return null;
  const valor = Number(match[1].replace(',', '.'));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

async function consultarIndicadorBccr(codigoIndicador, fechaBccr, email, token, url) {
  const { data } = await axios.get(url, {
    params: {
      Indicador: codigoIndicador,
      FechaInicio: fechaBccr,
      FechaFinal: fechaBccr,
      Nombre: 'MargenVivo',
      SubNiveles: 'N',
      CorreoElectronico: email,
      Token: token,
    },
    timeout: BCCR_TIMEOUT_MS,
  });
  return extraerValorXml(data);
}

/**
 * Consulta indicadores 317 (compra) y 318 (venta) del BCCR y guarda en indicadores_economicos.
 * Fallback obligatorio al último registro válido en BD o valor seguro si falla red/credenciales.
 */
async function obtenerTipoCambioHoy(idEmpresa = null) {
  const ahora = new Date();
  const hoyIso = ahora.toISOString().slice(0, 10);
  const fechaBccr = formatearFechaBccr(ahora);

  const email = process.env.BCCR_EMAIL;
  const token = process.env.BCCR_TOKEN;
  const url = process.env.BCCR_URL || DEFAULT_BCCR_URL;

  if (email && token && idEmpresa) {
    try {
      const [compra, venta] = await Promise.all([
        consultarIndicadorBccr(317, fechaBccr, email, token, url),
        consultarIndicadorBccr(318, fechaBccr, email, token, url),
      ]);

      if (compra && venta) {
        const existente = await IndicadorEconomico.findOne({
          where: { fecha_referencia: hoyIso, id_empresa: idEmpresa },
        });
        if (existente) {
          return await existente.update({
            fuente: 'BCCR',
            tipo_cambio_compra: compra,
            tipo_cambio_venta: venta,
            estado_sincronizacion: 'SINCRONIZADO',
            consultado_en: ahora,
          });
        }
        return await IndicadorEconomico.create({
          id_empresa: idEmpresa,
          fuente: 'BCCR',
          fecha_referencia: hoyIso,
          tipo_cambio_compra: compra,
          tipo_cambio_venta: venta,
          es_override_manual: false,
          estado_sincronizacion: 'SINCRONIZADO',
          consultado_en: ahora,
        });
      }
    } catch {
      // Continúa hacia el fallback obligatorio sin lanzar error fatal
    }
  }

  const ultimo = idEmpresa
    ? await IndicadorEconomico.findOne({
        where: { id_empresa: idEmpresa },
        order: [['fecha_referencia', 'DESC']],
      })
    : null;
  if (ultimo) {
    const plain = ultimo.toJSON();
    return {
      ...plain,
      fuente: plain.fecha_referencia === hoyIso ? plain.fuente : 'FALLBACK',
    };
  }

  return {
    id_indicador: null,
    id_empresa: idEmpresa,
    fuente: 'FALLBACK',
    fecha_referencia: hoyIso,
    tipo_cambio_compra: 510.0,
    tipo_cambio_venta: 518.0,
    es_override_manual: false,
    estado_sincronizacion: 'ERROR',
    consultado_en: ahora,
  };
}

module.exports = {
  obtenerTipoCambioHoy,
  obtenerTipoCambioActual: obtenerTipoCambioHoy,
};
