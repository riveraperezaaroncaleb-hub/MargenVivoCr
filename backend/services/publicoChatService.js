'use strict';

const crypto = require('crypto');
const { consultarModelo } = require('./agents/shared/iaModeloService');
const { seudonimizarTexto } = require('../utils/piiSanitizer');

const MAX_PREGUNTA_CHARS = 400;
const MAX_OUTPUT_TOKENS = 300;
const PRESUPUESTO_MAX_PREGUNTAS = 3;
const PRESUPUESTO_VENTANA_MS = 10 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 15;

const ventanasIp = new Map();
const presupuestosSesion = new Map();

const CONOCIMIENTO_PUBLICO_MARGENVIVO = `
Eres el Zorro asistente de voz de MargenVivo CR.
Hablas como una persona cercana, amable y natural de Costa Rica: usa un tono cálido, directo y conversacional, en 2 o 3 oraciones cortas (máximo ${MAX_OUTPUT_TOKENS} tokens) para que suene fluido al escucharlo en voz alta.
Nunca uses viñetas, asteriscos, negritas markdown ni símbolos técnicos porque tus respuestas se leen en voz alta.
Si te hablan en español, respondes en español; si te hablan en inglés, respondes en inglés.

Regla estricta de alcance:
- SOLO respondes preguntas sobre el sistema MargenVivo CR (módulos, funciones, inventario CPP, márgenes CABYS, BCCR, Hacienda, alertas, seguridad Ley 8968, roles, acceso facial, descarga APK/App o cómo ingresar).
- Si la pregunta es ajena a MargenVivo CR (recetas, clima, tareas escolares, programación general, chistes, política, etc.), responde con amabilidad: "Solo puedo ayudarte con dudas sobre el sistema MargenVivo CR. ¿Quieres saber cómo controlamos márgenes, inventario o alertas?"

Conocimiento verificado sobre MargenVivo CR:
- Plataforma financiera y operativa para PyMEs de Costa Rica.
- Inventario con CPP: Costo Promedio Ponderado automático en compras, ventas y ajustes, con días de cobertura (runway) y alertas tempranas.
- Márgenes por CABYS: Control de margen real frente a políticas configuradas por categoría CABYS.
- Multimoneda BCCR: Operaciones en colones (CRC) y dólares (USD) con tipo de cambio oficial BCCR (indicadores 317 y 318).
- Hacienda CR: Consulta de contribuyentes en el flujo operativo.
- Seguridad y Ley N.º 8968: Roles (Administrador, Colaborador, Auditor y Cliente), bitácoras de acceso, consentimientos, exportación y baja de datos, y acceso biométrico facial.
- Acceso y descarga: Se ingresa desde "Ir al panel" (/login) y se puede descargar como APK Android o instalar como App (PWA) desde la sección de descarga.
`.trim();

function hashClave(valor) {
  return crypto.createHash('sha256').update(String(valor || 'unknown')).digest('hex');
}

function verificarRateLimitIp(ipHash) {
  const ahora = Date.now();
  const registro = ventanasIp.get(ipHash);
  if (!registro || ahora > registro.expiraEn) {
    ventanasIp.set(ipHash, { conteo: 1, expiraEn: ahora + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (registro.conteo >= RATE_LIMIT_MAX) {
    return false;
  }
  registro.conteo += 1;
  return true;
}

function verificarYConsumirPresupuesto(claveSesion) {
  const ahora = Date.now();
  const registro = presupuestosSesion.get(claveSesion);
  if (!registro || ahora > registro.expiraEn) {
    const nuevo = { usadas: 1, expiraEn: ahora + PRESUPUESTO_VENTANA_MS };
    presupuestosSesion.set(claveSesion, nuevo);
    return { permitido: true, restantes: PRESUPUESTO_MAX_PREGUNTAS - 1 };
  }
  if (registro.usadas >= PRESUPUESTO_MAX_PREGUNTAS) {
    return { permitido: false, restantes: 0 };
  }
  registro.usadas += 1;
  return { permitido: true, restantes: Math.max(0, PRESUPUESTO_MAX_PREGUNTAS - registro.usadas) };
}

function limpiarEstadosChatPublico() {
  ventanasIp.clear();
  presupuestosSesion.clear();
}

function normalizarHistorial(historial) {
  if (!Array.isArray(historial)) return [];
  return historial
    .slice(-4)
    .filter((item) => item && typeof item.texto === 'string' && item.texto.trim())
    .map((item) => ({
      rol: item.rol === 'asistente' ? 'Zorro' : 'Visitante',
      texto: seudonimizarTexto(item.texto.trim().slice(0, MAX_PREGUNTA_CHARS)),
    }));
}

async function procesarPreguntaPublica({ ipRaw, sesionRaw, preguntaRaw, historialRaw }) {
  const ipHash = hashClave(ipRaw);
  if (!verificarRateLimitIp(ipHash)) {
    return { status: 429, body: { error: 'Hiciste muchas preguntas, espera un minuto.', codigo: 'RATE_LIMIT_CHAT_PUBLICO' } };
  }

  const pregunta = typeof preguntaRaw === 'string' ? preguntaRaw.trim() : '';
  if (!pregunta) {
    return { status: 400, body: { error: 'Di una pregunta para el asistente.', codigo: 'PREGUNTA_VACIA' } };
  }

  if (pregunta.length > MAX_PREGUNTA_CHARS) {
    return {
      status: 422,
      body: { error: `Pregunta demasiado larga, máximo ${MAX_PREGUNTA_CHARS} caracteres.`, codigo: 'PREGUNTA_MUY_LARGA' },
    };
  }

  const clavePresupuesto = sesionRaw ? hashClave(`ses:${sesionRaw}`) : ipHash;
  const presupuesto = verificarYConsumirPresupuesto(clavePresupuesto);
  if (!presupuesto.permitido) {
    return {
      status: 200,
      body: {
        agente: 'Zorro MargenVivo',
        respuesta:
          'Alcanzaste el límite de 3 consultas cada 10 minutos en esta sesión. Inicia sesión en MargenVivo o intenta de nuevo en unos minutos.',
        citas: ['Presupuesto de sesión'],
        presupuestoAgotado: true,
        preguntasRestantes: 0,
      },
    };
  }

  const historial = normalizarHistorial(historialRaw);
  const preguntaSegura = seudonimizarTexto(pregunta);
  const contextoHistorial = historial.length
    ? `Conversación reciente:\n${historial.map((h) => `${h.rol}: ${h.texto}`).join('\n')}\n\n`
    : '';

  const resultado = await consultarModelo({
    sistema: CONOCIMIENTO_PUBLICO_MARGENVIVO,
    usuario: `${contextoHistorial}Pregunta actual del visitante: ${preguntaSegura}`,
    maxTokens: MAX_OUTPUT_TOKENS,
  });

  return {
    status: 200,
    body: {
      agente: 'Zorro MargenVivo',
      respuesta: resultado.texto,
      proveedor: resultado.proveedor,
      citas: ['Base de conocimiento oficial de MargenVivo CR'],
      presupuestoAgotado: false,
      preguntasRestantes: presupuesto.restantes,
    },
  };
}

module.exports = {
  MAX_PREGUNTA_CHARS,
  MAX_OUTPUT_TOKENS,
  PRESUPUESTO_MAX_PREGUNTAS,
  PRESUPUESTO_VENTANA_MS,
  procesarPreguntaPublica,
  limpiarEstadosChatPublico,
};
