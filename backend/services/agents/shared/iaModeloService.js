'use strict';

const axios = require('axios');
const { BitacoraAgenteIA } = require('../../../models');
const { seudonimizarTexto } = require('../../../utils/piiSanitizer');

function resumenSeguro(valor) {
  const texto = seudonimizarTexto(typeof valor === 'string' ? valor : JSON.stringify(valor || {}));
  return texto.length > 4000 ? `${texto.slice(0, 4000)}...` : texto;
}

function obtenerConfiguracionModelo() {
  const proveedor = (process.env.IA_PROVIDER || 'openai').toLowerCase();
  if (proveedor === 'deepseek') {
    return {
      apiKey: process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY,
      baseUrl: (
        process.env.DEEPSEEK_BASE_URL ||
        process.env.OPENAI_BASE_URL ||
        'https://api.deepseek.com'
      ).replace(/\/$/, ''),
      modelo: process.env.DEEPSEEK_MODEL || process.env.OPENAI_MODEL || 'deepseek-flash',
      etiqueta: 'deepseek',
      esDeepSeek: true,
    };
  }

  return {
    apiKey: process.env.OPENAI_API_KEY,
    baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    modelo: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    etiqueta: 'openai',
    esDeepSeek: false,
  };
}

async function consultarModelo({ sistema, usuario, fallback }) {
  const config = obtenerConfiguracionModelo();
  if (!config.apiKey) {
    return { texto: fallback, tokens: 0, proveedor: 'heuristica-local', parcial: false };
  }

  const cuerpo = {
    model: config.modelo,
    messages: [
      { role: 'system', content: sistema },
      { role: 'user', content: usuario },
    ],
    temperature: 0.2,
    max_tokens: Number(process.env.IA_MAX_TOKENS) || 600,
  };
  if (config.esDeepSeek && process.env.IA_THINKING !== 'enabled') {
    cuerpo.thinking = { type: 'disabled' };
  }

  try {
    const { data } = await axios.post(
      `${config.baseUrl}/chat/completions`,
      cuerpo,
      {
        headers: { Authorization: `Bearer ${config.apiKey}` },
        timeout: Number(process.env.IA_TIMEOUT_MS) || 15000,
      }
    );

    const texto = data?.choices?.[0]?.message?.content?.trim();
    return {
      texto: texto || fallback,
      tokens: Number(data?.usage?.total_tokens) || 0,
      proveedor: `${config.etiqueta}:${config.modelo}`,
      parcial: !texto,
    };
  } catch {
    return { texto: fallback, tokens: 0, proveedor: 'heuristica-local', parcial: true };
  }
}

async function registrarEjecucion({
  id_empresa,
  id_usuario = null,
  numero_agente,
  nombre_agente,
  proveedor_modelo,
  resumen_entrada,
  resumen_salida,
  tokens_consumidos = 0,
  estado_ejecucion = 'EXITOSA',
}) {
  return BitacoraAgenteIA.create({
    id_empresa,
    id_usuario,
    numero_agente,
    nombre_agente,
    proveedor_modelo,
    resumen_entrada: resumenSeguro(resumen_entrada),
    resumen_salida: resumenSeguro(resumen_salida),
    tokens_consumidos,
    estado_ejecucion,
    ejecutada_en: new Date(),
  });
}

module.exports = { resumenSeguro, obtenerConfiguracionModelo, consultarModelo, registrarEjecucion };
