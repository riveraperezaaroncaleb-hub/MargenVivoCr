'use strict';

const axios = require('axios');
const { IndicadorEconomico } = require('../models');

const BCCR_TIMEOUT_MS = 6000;
const DEFAULT_BCCR_URL =
  'https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML';
const FX_FALLBACK_URL = process.env.FX_FALLBACK_URL || 'https://open.er-api.com/v6/latest/USD';
const FX_CACHE_TTL_MS = 5 * 60 * 1000;
const INDICADOR_TBP = Number(process.env.BCCR_TBP_INDICADOR) || 423;
const TBP_CACHE_TTL_MS = 60 * 60 * 1000;

let fxCache = { data: null, expiraEn: 0 };
let tbpCache = { data: null, expiraEn: 0 };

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

/**
 * Fuente alterna real y verificable (open.er-api.com) para cuando no hay
 * credenciales BCCR o la API oficial no responde. No inventa valores:
 * devuelve el tipo de cambio de mercado publicado o null.
 */
async function consultarTipoCambioAlternativo() {
  if (fxCache.data && fxCache.expiraEn > Date.now()) {
    return fxCache.data;
  }

  const { data } = await axios.get(FX_FALLBACK_URL, {
    timeout: BCCR_TIMEOUT_MS,
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
  });

  const tasa = Number(data?.rates?.CRC);
  if (!Number.isFinite(tasa) || tasa <= 0) return null;

  const resultado = {
    compra: tasa,
    venta: tasa,
    fuente: 'open.er-api.com',
    actualizado_en: data?.time_last_update_utc || null,
  };

  fxCache = { data: resultado, expiraEn: Date.now() + FX_CACHE_TTL_MS };
  return resultado;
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
 * Si la API falla, usa el último registro real guardado en BD. Nunca inventa un tipo de cambio.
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
      // Continúa hacia las fuentes alternas sin lanzar error fatal
    }
  }

  // Primer respaldo: el último tipo de cambio real guardado en indicadores_economicos.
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
      fuente: plain.fecha_referencia === hoyIso ? plain.fuente : 'ULTIMO_REGISTRO',
    };
  }

  // Segundo respaldo (solo si la base no tiene ningún registro): fuente externa alterna.
  try {
    const alterno = await consultarTipoCambioAlternativo();
    if (alterno) {
      return {
        id_indicador: null,
        id_empresa: idEmpresa,
        fuente: alterno.fuente,
        fecha_referencia: hoyIso,
        tipo_cambio_compra: alterno.compra,
        tipo_cambio_venta: alterno.venta,
        es_override_manual: false,
        estado_sincronizacion: 'SINCRONIZADO',
        consultado_en: ahora,
      };
    }
  } catch {
    // Sin fuente alterna disponible
  }

  return {
    id_indicador: null,
    id_empresa: idEmpresa,
    fuente: 'SIN_DATOS',
    fecha_referencia: hoyIso,
    tipo_cambio_compra: null,
    tipo_cambio_venta: null,
    es_override_manual: false,
    estado_sincronizacion: 'ERROR',
    consultado_en: ahora,
  };
}

/**
 * Consulta la Tasa Básica Pasiva (indicador oficial 423) del BCCR.
 * Devuelve null si no hay credenciales o el dato aún no está publicado.
 */
async function obtenerTasaBasicaPasiva() {
  if (tbpCache.data && tbpCache.expiraEn > Date.now()) {
    return tbpCache.data;
  }

  const email = process.env.BCCR_EMAIL;
  const token = process.env.BCCR_TOKEN;
  if (!email || !token) return null;

  const url = process.env.BCCR_URL || DEFAULT_BCCR_URL;
  const ahora = new Date();

  for (let diasAtras = 0; diasAtras < 4; diasAtras++) {
    const fecha = new Date(ahora);
    fecha.setDate(ahora.getDate() - diasAtras);
    try {
      const valor = await consultarIndicadorBccr(
        INDICADOR_TBP,
        formatearFechaBccr(fecha),
        email,
        token,
        url,
      );
      if (valor) {
        const resultado = {
          valor,
          fecha: fecha.toISOString().slice(0, 10),
          indicador: INDICADOR_TBP,
          fuente: 'BCCR',
        };
        tbpCache = { data: resultado, expiraEn: Date.now() + TBP_CACHE_TTL_MS };
        return resultado;
      }
    } catch {
      // Intenta con el día anterior
    }
  }

  return null;
}

module.exports = {
  obtenerTipoCambioHoy,
  obtenerTipoCambioActual: obtenerTipoCambioHoy,
  obtenerTasaBasicaPasiva,
};
