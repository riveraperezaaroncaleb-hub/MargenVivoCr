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
  if (proveedor === 'gemini') {
    return {
      apiKey: process.env.GEMINI_API_KEY,
      baseUrl: (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, ''),
      modelo: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
      etiqueta: 'gemini',
      esDeepSeek: false,
      esGemini: true,
    };
  }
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
      esGemini: false,
    };
  }

  return {
    apiKey: process.env.OPENAI_API_KEY,
    baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    modelo: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    etiqueta: 'openai',
    esDeepSeek: false,
    esGemini: false,
  };
}

async function cargarMemoriaAgente({ id_empresa, id_usuario = null, numero_agente, limite = 5 }) {
  if (!BitacoraAgenteIA || typeof BitacoraAgenteIA.findAll !== 'function' || !id_empresa || !numero_agente) {
    return [];
  }

  try {
    const where = {
      id_empresa,
      numero_agente: Number(numero_agente),
      estado_ejecucion: ['EXITOSA', 'PARCIAL'],
    };
    if (id_usuario) {
      where.id_usuario = id_usuario;
    }

    const previas = await BitacoraAgenteIA.findAll({
      where,
      attributes: ['resumen_entrada', 'resumen_salida', 'ejecutada_en'],
      order: [['ejecutada_en', 'DESC']],
      limit: Math.min(Math.max(Number(limite) || 5, 1), 10),
    });

    if (!Array.isArray(previas) || previas.length === 0) return [];

    const turnos = [];
    for (const row of [...previas].reverse()) {
      let entradaTexto = String(row.resumen_entrada || '').trim();
      let salidaTexto = String(row.resumen_salida || '').trim();
      try {
        const parsedOut = JSON.parse(salidaTexto);
        if (parsedOut?.diagnostico) salidaTexto = String(parsedOut.diagnostico);
      } catch {
        // Mantener texto plano si el JSON fue truncado
      }
      if (entradaTexto) {
        turnos.push({ role: 'user', content: entradaTexto.slice(0, 800) });
      }
      if (salidaTexto) {
        turnos.push({ role: 'assistant', content: salidaTexto.slice(0, 800) });
      }
    }
    return turnos;
  } catch {
    return [];
  }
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

  const turnosValidos = Array.isArray(historial)
    ? historial
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .slice(-6)
    : [];

  const cuerpo = {
    model: config.modelo,
    messages: [
      { role: 'system', content: sistema },
      ...turnosValidos.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: usuario },
    ],
    temperature: 0.2,
    max_tokens: Number(process.env.IA_MAX_TOKENS) || 600,
  };
  if (config.esDeepSeek && config.modelo === 'deepseek-reasoner' && process.env.IA_THINKING !== 'enabled') {
    cuerpo.thinking = { type: 'disabled' };
  }

  try {
    if (config.esGemini) {
      const { data } = await axios.post(
        `${config.baseUrl}/models/${encodeURIComponent(config.modelo)}:generateContent`,
        {
          systemInstruction: { parts: [{ text: sistema }] },
          contents: [
            ...turnosValidos.map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            })),
            { role: 'user', parts: [{ text: usuario }] },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: Number(process.env.IA_MAX_TOKENS) || 600,
          },
        },
        {
          headers: {
            'x-goog-api-key': config.apiKey,
            'Content-Type': 'application/json',
          },
          timeout: Number(process.env.IA_TIMEOUT_MS) || 8000,
        }
      );

      const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!texto) {
        const emptyErr = new Error(`El proveedor ${config.etiqueta} (${config.modelo}) devolvió una respuesta vacía.`);
        emptyErr.code = 'IA_RESPUESTA_VACIA';
        emptyErr.status = 502;
        emptyErr.proveedor = `${config.etiqueta}:${config.modelo}`;
        throw emptyErr;
      }

      return {
        texto,
        tokens: Number(data?.usageMetadata?.totalTokenCount) || 0,
        proveedor: `${config.etiqueta}:${config.modelo}`,
        parcial: false,
      };
    }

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

module.exports = { resumenSeguro, obtenerConfiguracionModelo, cargarMemoriaAgente, consultarModelo, registrarEjecucion };
