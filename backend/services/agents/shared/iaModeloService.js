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
      modelo: process.env.DEEPSEEK_MODEL || process.env.OPENAI_MODEL || 'deepseek-chat',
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

async function consultarModelo({ sistema, usuario, historial = [] }) {
  const config = obtenerConfiguracionModelo();
  if (!config.apiKey) {
    const err = new Error(`Falta API key configurada para el proveedor IA (${config.etiqueta}).`);
    err.code = 'IA_API_KEY_FALTANTE';
    err.status = 503;
    err.proveedor = `${config.etiqueta}:${config.modelo}`;
    throw err;
  }

  const mensajesHistorial = Array.isArray(historial)
    ? historial
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }))
    : [];

  const cuerpo = {
    model: config.modelo,
    messages: [
      { role: 'system', content: sistema },
      ...mensajesHistorial,
      { role: 'user', content: usuario },
    ],
    temperature: 0.2,
    max_tokens: Number(process.env.IA_MAX_TOKENS) || 600,
  };
  if (config.esDeepSeek && config.modelo === 'deepseek-reasoner' && process.env.IA_THINKING !== 'enabled') {
    cuerpo.thinking = { type: 'disabled' };
  }

  try {
    const { data } = await axios.post(
      `${config.baseUrl}/chat/completions`,
      cuerpo,
      {
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: Number(process.env.IA_TIMEOUT_MS) || 8000,
      }
    );

    const texto = data?.choices?.[0]?.message?.content?.trim();
    if (!texto) {
      const emptyErr = new Error(`El proveedor ${config.etiqueta} (${config.modelo}) devolvió una respuesta vacía.`);
      emptyErr.code = 'IA_RESPUESTA_VACIA';
      emptyErr.status = 502;
      emptyErr.proveedor = `${config.etiqueta}:${config.modelo}`;
      throw emptyErr;
    }

    return {
      texto,
      tokens: Number(data?.usage?.total_tokens) || 0,
      proveedor: `${config.etiqueta}:${config.modelo}`,
      parcial: false,
    };
  } catch (err) {
    if (err.code === 'IA_RESPUESTA_VACIA') throw err;
    const isTimeout = err.code === 'ECONNABORTED' || /timeout/i.test(err.message || '');
    const status = isTimeout ? 504 : err.response?.status || 502;
    const detalleProveedor = err.response?.data?.error?.message || err.message || 'Error de conexión';
    const wrapped = new Error(`Error proveedor IA (${config.etiqueta}:${config.modelo}) [${status}]: ${detalleProveedor}`);
    wrapped.code = isTimeout ? 'IA_TIMEOUT' : 'IA_PROVEEDOR_ERROR';
    wrapped.status = status;
    wrapped.proveedor = `${config.etiqueta}:${config.modelo}`;
    throw wrapped;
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
