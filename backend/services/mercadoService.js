'use strict';

const axios = require('axios');

const YAHOO_CHART_URL =
  process.env.YAHOO_FINANCE_CHART_URL || 'https://query1.finance.yahoo.com/v8/finance/chart';
const CACHE_TTL_MS = Number(process.env.MARKET_CACHE_TTL_MS) || 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = Number(process.env.MARKET_TIMEOUT_MS) || 8000;

const INSTRUMENTOS = [
  { simbolo: '^GSPC', nombre: 'S&P 500 (EE. UU.)', nota: 'Referencia consumo e importaciones' },
  { simbolo: '^NDX', nombre: 'NASDAQ 100', nota: 'Tecnología y servicios digitales' },
  { simbolo: '^DJI', nombre: 'Dow Jones Industrial', nota: 'Industria y logística global' },
  { simbolo: 'GC=F', nombre: 'Oro (USD/oz)', nota: 'Refugio cambiario' },
  { simbolo: 'CL=F', nombre: 'Petróleo WTI (USD/bbl)', nota: 'Impacta fletes y distribución CR' },
];

let cache = { data: null, expiraEn: 0 };

async function consultarCotizacion(instrumento) {
  const url = `${YAHOO_CHART_URL}/${encodeURIComponent(instrumento.simbolo)}`;
  const { data } = await axios.get(url, {
    params: { interval: '1d', range: '1d' },
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    timeout: REQUEST_TIMEOUT_MS,
  });

  const meta = data?.chart?.result?.[0]?.meta;
  if (!meta) throw new Error(`Sin datos para ${instrumento.simbolo}`);

  const valor = Number(meta.regularMarketPrice);
  if (!Number.isFinite(valor) || valor <= 0) {
    throw new Error(`Cotización inválida para ${instrumento.simbolo}`);
  }

  const cierreAnterior = Number(meta.chartPreviousClose ?? meta.previousClose);
  const variacionMeta = Number(meta.regularMarketChangePercent);
  const variacionPct = Number.isFinite(variacionMeta)
    ? variacionMeta
    : cierreAnterior > 0
      ? ((valor - cierreAnterior) / cierreAnterior) * 100
      : null;

  const marcaTiempo = Number(meta.regularMarketTime);

  return {
    simbolo: instrumento.simbolo,
    nombre: instrumento.nombre,
    nota: instrumento.nota,
    valor,
    variacion_pct: variacionPct,
    moneda: meta.currency || 'USD',
    actualizado_en: Number.isFinite(marcaTiempo) ? new Date(marcaTiempo * 1000).toISOString() : null,
    fuente: 'Yahoo Finance',
    url_verificacion: `https://finance.yahoo.com/quote/${encodeURIComponent(instrumento.simbolo)}`,
  };
}

async function obtenerMercadoGlobal() {
  const ahora = Date.now();
  if (cache.data && cache.expiraEn > ahora) {
    return cache.data;
  }

  const resultados = await Promise.allSettled(INSTRUMENTOS.map(consultarCotizacion));
  const items = [];
  const noDisponibles = [];

  resultados.forEach((resultado, indice) => {
    if (resultado.status === 'fulfilled') {
      items.push(resultado.value);
    } else {
      noDisponibles.push(INSTRUMENTOS[indice].simbolo);
    }
  });

  if (items.length === 0) {
    throw new Error('No se pudo obtener ninguna cotización real');
  }

  const data = {
    fuente: 'Yahoo Finance',
    consultado_en: new Date().toISOString(),
    items,
    no_disponibles: noDisponibles,
  };

  cache = { data, expiraEn: ahora + CACHE_TTL_MS };
  return data;
}

module.exports = {
  obtenerMercadoGlobal,
};
