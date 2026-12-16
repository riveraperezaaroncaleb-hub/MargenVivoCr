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
Eres Foxi, el zorro asistente de voz de MargenVivo CR.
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

const RESPUESTAS_LOCALES = {
  saludo: {
    es: '¡Hola! Soy Foxi, el zorro de MargenVivo. Puedo ayudarte con márgenes, inventario con CPP, tipo de cambio BCCR, Hacienda, roles, seguridad Ley 8968 y acceso a la plataforma. ¿Sobre cuál tema quieres saber?',
    en: 'Hi! I am Foxi, the MargenVivo Fox. I can help you with margins, CPP inventory, BCCR exchange rates, Hacienda, roles, Law 8968 security and platform access. What would you like to know?',
  },
  gracias: {
    es: 'Con gusto. Si tienes otra duda sobre MargenVivo, aquí estoy para ayudarte.',
    en: 'You are welcome. If you have another question about MargenVivo, I am here to help.',
  },
  identidad: {
    es: 'Soy Foxi, el zorro de MargenVivo, tu asistente de voz para explicar cómo funciona la plataforma. Puedo orientarte sobre márgenes, inventario con CPP, BCCR, Hacienda, roles, seguridad y acceso.',
    en: 'I am Foxi, the MargenVivo Fox, your voice assistant for explaining how the platform works. I can guide you on margins, CPP inventory, BCCR, Hacienda, roles, security and access.',
  },
  acceso: {
    es: 'Puedes ingresar desde el botón Ir al panel o en la ruta /login con tu usuario o correo y contraseña. Si olvidaste tu contraseña, usa la opción de recuperación; si aún no tienes cuenta, solicita tu registro desde la pantalla de acceso.',
    en: 'You can sign in from the Go to panel button or at /login with your username or email and password. If you forgot your password, use the recovery option; if you do not have an account yet, request registration from the login screen.',
  },
  app: {
    es: 'MargenVivo se puede usar desde el navegador y también descargar como APK para Android o instalar como aplicación PWA desde la sección de descarga de la página principal.',
    en: 'MargenVivo works in the browser and can also be downloaded as an Android APK or installed as a PWA from the download section on the main page.',
  },
  precios: {
    es: 'No tengo una lista de precios publicada para darte una cifra exacta. Puedes consultar los planes o solicitar información desde el formulario de contacto de MargenVivo.',
    en: 'I do not have a published price list to give you an exact figure. You can check the plans or request information through the MargenVivo contact form.',
  },
  margen: {
    es: 'MargenVivo calcula tu margen real comparando ventas, compras y gastos, y lo controla contra las políticas de margen por categoría CABYS. Así detectas a tiempo productos que venden mucho pero dejan poca ganancia.',
    en: 'MargenVivo calculates your real margin by comparing sales, purchases and expenses, and checks it against margin policies by CABYS category. That helps you spot products that sell well but leave little profit.',
  },
  inventario: {
    es: 'El inventario usa Costo Promedio Ponderado, o CPP, automático en compras, ventas y ajustes. Además calcula los días de cobertura o runway y te avisa cuando un producto está por agotarse o inmovilizado.',
    en: 'Inventory uses automatic Weighted Average Cost, or CPP, across purchases, sales and adjustments. It also calculates coverage days or runway and alerts you when a product is running low or sitting idle.',
  },
  bccr: {
    es: 'MargenVivo trabaja en colones y dólares con el tipo de cambio oficial del BCCR, usando los indicadores 317 y 318. Así tus compras, ventas y márgenes se mantienen consistentes entre monedas.',
    en: 'MargenVivo works in colones and dollars using the official BCCR exchange rate, with indicators 317 and 318. That keeps your purchases, sales and margins consistent across currencies.',
  },
  hacienda: {
    es: 'MargenVivo se integra con Hacienda de Costa Rica para consultar contribuyentes dentro del flujo operativo. Así validas los datos de clientes y proveedores antes de registrar compras o ventas.',
    en: 'MargenVivo integrates with Costa Rica Hacienda to look up taxpayers within the operational flow. That helps you validate customer and supplier data before recording purchases or sales.',
  },
  seguridad: {
    es: 'MargenVivo protege tus datos cumpliendo la Ley 8968: usa roles con permisos, bitácoras de acceso, consentimientos, exportación y eliminación de datos, y acceso biométrico facial. Los permisos reales se validan en el servidor.',
    en: 'MargenVivo protects your data under Law 8968: it uses role-based permissions, access logs, consents, data export and deletion, and facial biometric access. Actual permissions are enforced on the server.',
  },
  roles: {
    es: 'MargenVivo maneja cuatro roles: Administrador, Colaborador, Auditor y Cliente. Cada uno ve solo las funciones y datos que le corresponden, con control de acceso validado en el backend.',
    en: 'MargenVivo has four roles: Administrator, Collaborator, Auditor and Client. Each role only sees the functions and data it is allowed to access, enforced by backend role-based access control.',
  },
  alertas: {
    es: 'Las alertas de MargenVivo detectan desviaciones de margen, productos sin rotación, bajo runway o compras fuera de política. Te avisan a tiempo para que actúes antes de que se convierta en pérdida.',
    en: 'MargenVivo alerts detect margin deviations, slow-moving products, low runway or off-policy purchases. They warn you in time so you can act before it turns into a loss.',
  },
  agentes: {
    es: 'MargenVivo incluye agentes de inteligencia artificial que apoyan el análisis de facturas, márgenes, alertas y reportes. Siempre trabajan con datos depurados y respetan los permisos del usuario.',
    en: 'MargenVivo includes artificial intelligence agents that support invoice, margin, alert and report analysis. They always work with sanitized data and respect user permissions.',
  },
  general: {
    es: 'MargenVivo es una plataforma para PyMEs de Costa Rica que conecta ventas, compras, gastos e inventario. Te ayuda a calcular el margen neto real, los días de cobertura de inventario y alertas tempranas, con soporte para colones, dólares, BCCR y Hacienda.',
    en: 'MargenVivo is a platform for small and medium businesses in Costa Rica that connects sales, purchases, expenses and inventory. It helps you calculate real net margin, inventory coverage days and early alerts, with support for colones, dollars, BCCR and Hacienda.',
  },
  fueraAlcance: {
    es: 'Solo puedo ayudarte con dudas sobre el sistema MargenVivo CR. ¿Quieres saber cómo controlamos márgenes, inventario o alertas?',
    en: 'I can only help with questions about the MargenVivo CR system. Would you like to know how we manage margins, inventory or alerts?',
  },
};

const TEMAS_LOCALES = [
  { clave: /\b(ingresar|ingreso|login|iniciar sesion|contrasena|usuario|registro|registrarme|entrar|acceso|recuperar)\b/, respuesta: 'acceso' },
  { clave: /\b(app|apk|pwa|descargar|descarga|instalar|android|movil|celular)\b/, respuesta: 'app' },
  { clave: /\b(precio|precios|plan|planes|suscripcion|costo|cuanto cuesta|cuesta)\b/, respuesta: 'precios' },
  { clave: /\b(cabys|margen|margenes|rentabilidad|ganancia|utilidad)\b/, respuesta: 'margen' },
  { clave: /\b(cpp|costo promedio|inventario|stock|runway|cobertura|existencias?|bodega)\b/, respuesta: 'inventario' },
  { clave: /\b(bccr|tipo de cambio|cambio|dolar|dolares|colones|crc|usd|moneda|multimoneda)\b/, respuesta: 'bccr' },
  { clave: /\b(hacienda|contribuyente|cedula|factura electronica|facturacion)\b/, respuesta: 'hacienda' },
  { clave: /\b(seguridad|8968|privacidad|datos personales|biometric|facial|consentimiento|auditoria|bitacora|proteccion)\b/, respuesta: 'seguridad' },
  { clave: /\b(roles?|administrador|colaborador|auditor|cliente|permisos?|rbac)\b/, respuesta: 'roles' },
  { clave: /\b(alertas?|fuga|desviacion|aviso)\b/, respuesta: 'alertas' },
  { clave: /\b(agentes?|inteligencia artificial|\bia\b|automatizacion|n8n)\b/, respuesta: 'agentes' },
  { clave: /\b(compras?|ventas?|gastos?|modulos?|funciones|sistema|plataforma|margenvivo|que hace|como funciona)\b/, respuesta: 'general' },
];

function normalizarPreguntaLocal(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectarIdiomaLocal(textoNormalizado) {
  const tieneIngles = /\b(what|how|does|do|can|is|are|the|with|about|margin|inventory|security|roles?|app|download|login|price|hello|hi|thanks|thank you|where|when|why)\b/.test(
    textoNormalizado
  );
  const tieneEspanol = /\b(que|como|cuando|donde|por|para|con|una|unos|las|los|del|margen|inventario|seguridad|roles|descargar|ingresar|precio|hola|gracias)\b/.test(
    textoNormalizado
  );
  return tieneIngles && !tieneEspanol ? 'en' : 'es';
}

function responderConConocimientoLocal(pregunta) {
  const normalizada = normalizarPreguntaLocal(pregunta);
  const idioma = detectarIdiomaLocal(normalizada);

  if (/^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|hi|hello)(\s+(foxi|zorro|asistente))?$/.test(normalizada)) {
    return RESPUESTAS_LOCALES.saludo[idioma];
  }
  if (/^(gracias|muchas gracias|thanks|thank you|ok gracias)(\s+(foxi|zorro|asistente))?$/.test(normalizada)) {
    return RESPUESTAS_LOCALES.gracias[idioma];
  }
  if (/\b(quien eres|que eres|como te llamas|tu nombre|who are you|what are you)\b/.test(normalizada)) {
    return RESPUESTAS_LOCALES.identidad[idioma];
  }

  for (const tema of TEMAS_LOCALES) {
    if (tema.clave.test(normalizada)) {
      return RESPUESTAS_LOCALES[tema.respuesta][idioma];
    }
  }
  return RESPUESTAS_LOCALES.fueraAlcance[idioma];
}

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
      rol: item.rol === 'asistente' ? 'Foxi' : 'Visitante',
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
        agente: 'Foxi MargenVivo',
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

  let resultado;
  try {
    resultado = await consultarModelo({
      sistema: CONOCIMIENTO_PUBLICO_MARGENVIVO,
      usuario: `${contextoHistorial}Pregunta actual del visitante: ${preguntaSegura}`,
      maxTokens: MAX_OUTPUT_TOKENS,
    });
  } catch {
    // Respaldo local: el asistente público sigue respondiendo aunque falte la API key
    // de IA o el proveedor esté caído, para no dejar la landing sin voz.
    resultado = {
      texto: responderConConocimientoLocal(pregunta),
      proveedor: 'local:conocimiento-margenvivo',
    };
  }

  return {
    status: 200,
    body: {
      agente: 'Foxi MargenVivo',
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
  responderConConocimientoLocal,
};
