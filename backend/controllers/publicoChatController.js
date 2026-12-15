'use strict';

const crypto = require('crypto');
const { consultarModelo } = require('../services/agents/shared/iaModeloService');
const { seudonimizarTexto } = require('../utils/piiSanitizer');

const MAX_PREGUNTA_CHARS = 400;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 15;
const ventanasIp = new Map();

const CONOCIMIENTO_PUBLICO_MARGENVIVO = `
Eres Sofía, la agente ejecutiva de inteligencia artificial de MargenVivo CR.
Respondes con calidez, claridad, precisión y en máximo 3 o 4 oraciones (salvo que pidan más detalle), ideal tanto para leer en chat como para escuchar por voz.
Si te preguntan en inglés, respondes en inglés; si te hablan en español, respondes en español.

Conocimiento verificado sobre MargenVivo CR:
- Qué es: Plataforma financiera y operativa para PyMEs de Costa Rica.
- Inventario con CPP: Calcula el Costo Promedio Ponderado automáticamente con cada compra, venta o ajuste de inventario, mostrando días de cobertura (runway) y alertas de reposición.
- Márgenes por CABYS: Controla el margen real por producto/servicio frente a la política de margen configurada por la empresa.
- Compras y ventas multimoneda: Registra operaciones en colones (CRC) y dólares (USD) usando el tipo de cambio oficial del Banco Central de Costa Rica (BCCR, indicadores 317 y 318).
- Integración con Hacienda CR: Consulta de contribuyentes y validación de cédulas físicas/jurídicas desde el flujo operativo.
- Alertas tempranas: Detecta fugas de gastos, duplicados, márgenes críticos y riesgo de desabastecimiento.
- Seguridad y Ley N.º 8968: Roles diferenciados (Administrador, Colaborador, Auditor y Cliente), bitácoras de acceso, gestión de consentimientos, exportación y baja de datos, y acceso biométrico facial con prueba de vida y descriptores cifrados.
- Cómo probar o usar: Desde la landing page se puede ir a "Ir al panel" (/login) para iniciar sesión o solicitar acceso.
- Descarga móvil y escritorio: En la sección "Descargar" de esta misma página se puede descargar la app nativa de Android (.apk desde GitHub Releases) o instalar como aplicación web independiente (PWA) con el botón "Instalar como App".
- Regla de honestidad: No inventes precios de suscripción, teléfonos ni correos que no estén confirmados; si preguntan por precios o soporte personalizado, indícales que inicien sesión o soliciten acceso desde la plataforma.
`.trim();

function obtenerHashIp(req) {
  const raw = (req.ip || req.headers['x-forwarded-for'] || 'unknown').toString().split(',')[0].trim();
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function verificarRateLimit(ipHash) {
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

function limpiarVentanasRateLimit() {
  ventanasIp.clear();
}

function normalizarHistorial(historial) {
  if (!Array.isArray(historial)) return [];
  return historial
    .slice(-6)
    .filter((item) => item && typeof item.texto === 'string' && item.texto.trim())
    .map((item) => ({
      rol: item.rol === 'asistente' ? 'Sofía' : 'Visitante',
      texto: seudonimizarTexto(item.texto.trim().slice(0, MAX_PREGUNTA_CHARS)),
    }));
}

async function responderChatPublico(req, res) {
  const ipHash = obtenerHashIp(req);
  if (!verificarRateLimit(ipHash)) {
    return res.status(429).json({
      error: 'Hiciste muchas preguntas, espera un minuto.',
      codigo: 'RATE_LIMIT_CHAT_PUBLICO',
    });
  }

  const preguntaRaw = typeof req.body?.pregunta === 'string' ? req.body.pregunta.trim() : '';
  if (!preguntaRaw) {
    return res.status(400).json({
      error: 'Escribe o di una pregunta para Sofía.',
      codigo: 'PREGUNTA_VACIA',
    });
  }

  if (preguntaRaw.length > MAX_PREGUNTA_CHARS) {
    return res.status(422).json({
      error: `Pregunta demasiado larga, máximo ${MAX_PREGUNTA_CHARS} caracteres.`,
      codigo: 'PREGUNTA_MUY_LARGA',
    });
  }

  const historial = normalizarHistorial(req.body?.historial);
  const preguntaSegura = seudonimizarTexto(preguntaRaw);
  const contextoHistorial = historial.length
    ? `Conversación reciente:\n${historial.map((h) => `${h.rol}: ${h.texto}`).join('\n')}\n\n`
    : '';

  try {
    const resultado = await consultarModelo({
      sistema: CONOCIMIENTO_PUBLICO_MARGENVIVO,
      usuario: `${contextoHistorial}Pregunta actual del visitante: ${preguntaSegura}`,
    });

    return res.status(200).json({
      agente: 'Sofía',
      respuesta: resultado.texto,
      proveedor: resultado.proveedor,
      citas: ['Base de conocimiento oficial de MargenVivo CR'],
    });
  } catch (err) {
    const status = err.status === 503 ? 503 : err.status === 504 ? 504 : 502;
    return res.status(status).json({
      error:
        status === 503
          ? 'Sofía no está disponible en este momento porque falta configurar la clave de IA.'
          : 'No pude conectar con el cerebro de Sofía en este momento. Intenta de nuevo en unos segundos.',
      codigo: err.code || 'IA_NO_DISPONIBLE',
    });
  }
}

module.exports = {
  responderChatPublico,
  limpiarVentanasRateLimit,
};
