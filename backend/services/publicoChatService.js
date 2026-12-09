'use strict';

const crypto = require('crypto');
const { DocumentoRag } = require('../models');
const { consultarModelo } = require('./agents/shared/iaModeloService');

const LIMITE_POR_MINUTO = 10;
const VENTANA_RATE_LIMIT_MS = 60 * 1000;
const MAX_PREGUNTA_CARACTERES = 300;
const MAX_HISTORIAL_MENSAJES = 6;
const MENSAJE_NO_DISPONIBLE = 'Esa información no está disponible aquí';

const STOPWORDS_ES = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a', 'en', 'y', 'o',
  'que', 'es', 'son', 'por', 'para', 'con', 'sin', 'sobre', 'como', 'cual', 'cuales', 'se', 'su',
  'sus', 'lo', 'le', 'les', 'me', 'te', 'nos', 'mi', 'tu', 'esta', 'este', 'esto', 'ese', 'esa',
  'hay', 'si', 'no', 'mas', 'pero', 'donde', 'cuando', 'quien', 'cuanto', 'tiene', 'tienen',
]);

const registroRateLimit = new Map();
const sesionesMemoria = new Map();

function hashearIp(ip) {
  return crypto.createHash('sha256').update(String(ip || 'desconocida')).digest('hex');
}

function verificarLimitePorIp(ip, ahora = Date.now()) {
  const ipHash = hashearIp(ip);
  const limiteInferior = ahora - VENTANA_RATE_LIMIT_MS;
  const previos = (registroRateLimit.get(ipHash) || []).filter((ts) => ts > limiteInferior);

  if (previos.length >= LIMITE_POR_MINUTO) {
    registroRateLimit.set(ipHash, previos);
    return { permitido: false, ipHash, restantes: 0 };
  }

  previos.push(ahora);
  registroRateLimit.set(ipHash, previos);
  return { permitido: true, ipHash, restantes: LIMITE_POR_MINUTO - previos.length };
}

function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizar(texto) {
  return normalizarTexto(texto)
    .split(' ')
    .filter((token) => token.length >= 2 && !STOPWORDS_ES.has(token));
}

function dividirEnFragmentos(texto, maxLongitud = 450) {
  const parrafos = String(texto || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const fragmentos = [];
  for (const parrafo of parrafos) {
    if (parrafo.length <= maxLongitud) {
      fragmentos.push(parrafo);
      continue;
    }
    for (let i = 0; i < parrafo.length; i += maxLongitud) {
      fragmentos.push(parrafo.slice(i, i + maxLongitud).trim());
    }
  }
  return fragmentos;
}

async function buscarFragmentosPublicos(pregunta, limite = 4) {
  const tokensPregunta = Array.from(new Set(tokenizar(pregunta)));
  if (tokensPregunta.length === 0) return [];

  const documentos = await DocumentoRag.findAll({
    where: { es_publico: true, activo: true },
    attributes: ['id_documento', 'titulo', 'categoria_doc', 'contenido_texto', 'fuente_referencia'],
  });

  const candidatos = [];
  for (const doc of documentos) {
    const tituloNorm = normalizarTexto(doc.titulo);
    const fragmentos = dividirEnFragmentos(doc.contenido_texto);

    for (const fragmento of fragmentos) {
      const fragmentoNorm = normalizarTexto(fragmento);
      let puntaje = 0;

      for (const token of tokensPregunta) {
        if (fragmentoNorm.includes(token)) puntaje += 2;
        if (tituloNorm.includes(token)) puntaje += 1;
      }

      if (puntaje > 0) {
        candidatos.push({
          id_documento: doc.id_documento,
          titulo: doc.titulo,
          categoria_doc: doc.categoria_doc,
          fuente_referencia: doc.fuente_referencia || null,
          contenido: fragmento,
          puntaje,
        });
      }
    }
  }

  return candidatos.sort((a, b) => b.puntaje - a.puntaje).slice(0, limite);
}

function normalizarHistorial(historial) {
  if (!Array.isArray(historial)) return [];
  return historial
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0
    )
    .slice(-MAX_HISTORIAL_MENSAJES)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 1000),
    }));
}

async function responderChatPublico({ pregunta, historial, session_id = null } = {}) {
  const preguntaLimpia = typeof pregunta === 'string' ? pregunta.trim() : '';
  if (!preguntaLimpia) {
    const err = new Error('La pregunta es obligatoria');
    err.statusCode = 400;
    throw err;
  }
  if (preguntaLimpia.length > MAX_PREGUNTA_CARACTERES) {
    const err = new Error(`Pregunta demasiado larga, máximo ${MAX_PREGUNTA_CARACTERES} caracteres`);
    err.statusCode = 422;
    throw err;
  }

  const claveSesion = typeof session_id === 'string' && session_id.trim() ? session_id.trim() : null;
  const historialRecibido = normalizarHistorial(historial);
  const historialSesion =
    historialRecibido.length > 0
      ? historialRecibido
      : (claveSesion ? sesionesMemoria.get(claveSesion) || [] : []).slice(-MAX_HISTORIAL_MENSAJES);

  const fragmentos = await buscarFragmentosPublicos(preguntaLimpia);
  if (fragmentos.length === 0) {
    if (claveSesion) {
      sesionesMemoria.set(
        claveSesion,
        [
          ...historialSesion,
          { role: 'user', content: preguntaLimpia },
          { role: 'assistant', content: MENSAJE_NO_DISPONIBLE },
        ].slice(-MAX_HISTORIAL_MENSAJES)
      );
    }
    return {
      respuesta: MENSAJE_NO_DISPONIBLE,
      citas: [],
    };
  }

  const contexto = fragmentos
    .map((f, idx) => `[${idx + 1}] (${f.titulo}) ${f.contenido}`)
    .join('\n\n');

  const sistema = [
    'Eres el asistente público de MargenVivo.',
    'Responde exclusivamente usando los fragmentos de documentos públicos provistos abajo.',
    `Si los fragmentos no contienen la respuesta, responde exactamente: "${MENSAJE_NO_DISPONIBLE}".`,
    'Cita las fuentes usadas con [n]. No inventes datos ni reveles información interna.',
    '',
    'Fragmentos públicos disponibles:',
    contexto,
  ].join('\n');

  const resultado = await consultarModelo({
    sistema,
    usuario: preguntaLimpia,
    historial: historialSesion,
  });

  if (claveSesion) {
    sesionesMemoria.set(
      claveSesion,
      [
        ...historialSesion,
        { role: 'user', content: preguntaLimpia },
        { role: 'assistant', content: resultado.texto },
      ].slice(-MAX_HISTORIAL_MENSAJES)
    );
  }

  return {
    respuesta: resultado.texto,
    citas: fragmentos.map((f, idx) => ({
      numero: idx + 1,
      titulo: f.titulo,
      categoria_doc: f.categoria_doc,
    })),
  };
}

function resetearEstadoPublico() {
  registroRateLimit.clear();
  sesionesMemoria.clear();
}

module.exports = {
  LIMITE_POR_MINUTO,
  MAX_PREGUNTA_CARACTERES,
  MAX_HISTORIAL_MENSAJES,
  MENSAJE_NO_DISPONIBLE,
  hashearIp,
  verificarLimitePorIp,
  buscarFragmentosPublicos,
  responderChatPublico,
  resetearEstadoPublico,
  _registroRateLimit: registroRateLimit,
};
