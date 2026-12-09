'use strict';

const { Op } = require('sequelize');
const {
  ItemCatalogo,
  GastoOperativo,
  CategoriaOperativa,
  AlertaAnomalia,
  DocumentoRag,
  ConsentimientoLegal,
  SolicitudEliminacionDatos,
  BitacoraAuditoriaAcceso,
  BitacoraAgenteIA,
  MemoriaAgenteIA,
  Usuario,
} = require('../models');
const { eliminarContactoPii, seudonimizarTexto } = require('../utils/piiSanitizer');
const { analizarFactura } = require('./agents/ag01FacturaService');
const { analizarMargenes } = require('./agents/ag07MargenesService');
const {
  consultarModelo,
  registrarEjecucion,
  resumenSeguro,
} = require('./agents/shared/iaModeloService');

const AGENTES = Object.freeze([
  {
    numero: 1,
    codigo: 'AG-01',
    nombre: 'Extractor de Facturas y Comprobantes',
    es_chatbot: false,
    roles_permitidos: ['Administrador', 'Colaborador'],
    proposito: 'Extrae emisor, cédula, fecha, líneas, impuestos y total desde OCR/XML/PDF de facturas.',
    proteccion_datos: 'Enmascara cuentas IBAN antes de enviar al LLM.',
  },
  {
    numero: 2,
    codigo: 'AG-02',
    nombre: 'Asistente Conversacional RAG del Negocio',
    es_chatbot: true,
    roles_permitidos: ['Administrador', 'Colaborador', 'Auditor', 'Cliente'],
    proposito: 'Responde preguntas usando documentos internos autorizados por rol y cita la fuente.',
    proteccion_datos: 'Filtra documentos según jerarquía RBAC del usuario.',
  },
  {
    numero: 3,
    codigo: 'AG-03',
    nombre: 'Generador de Campañas y Fichas Comerciales',
    es_chatbot: false,
    roles_permitidos: ['Administrador'],
    proposito: 'Genera copy comercial y ficha promocional para ítems con stock o margen disponible.',
    proteccion_datos: 'Opera únicamente con metadatos públicos de catálogo sin PII.',
  },
  {
    numero: 4,
    codigo: 'AG-04',
    nombre: 'Analista Contable y Clasificador de Gastos',
    es_chatbot: false,
    roles_permitidos: ['Administrador', 'Colaborador', 'Auditor'],
    proposito: 'Clasifica gastos, estima deducibilidad y detecta fugas presupuestarias o duplicidades.',
    proteccion_datos: 'Seudonimiza nombres, correos y cuentas antes del análisis.',
  },
  {
    numero: 5,
    codigo: 'AG-05',
    nombre: 'Agente de Talento y Productividad Operativa',
    es_chatbot: false,
    roles_permitidos: ['Administrador'],
    proposito: 'Evalúa perfiles o carga operativa por área para recomendar ajuste o redistribución de turnos.',
    proteccion_datos: 'Elimina teléfono, correo, cédula y dirección antes de procesar.',
  },
  {
    numero: 6,
    codigo: 'AG-06',
    nombre: 'Triaje y Respuesta de Atención al Cliente',
    es_chatbot: true,
    roles_permitidos: ['Administrador', 'Colaborador', 'Cliente'],
    proposito: 'Clasifica urgencia y sentimiento de consultas/reclamos y redacta borrador empático.',
    proteccion_datos: 'Minimiza exposición de historial privado del cliente.',
  },
  {
    numero: 7,
    codigo: 'AG-07',
    nombre: 'Analista Ejecutivo de Márgenes y Fugas',
    es_chatbot: false,
    roles_permitidos: ['Administrador', 'Colaborador', 'Auditor'],
    proposito: 'Genera diagnóstico ejecutivo de márgenes bajo umbral, runway crítico (<7 días) y alertas.',
    proteccion_datos: 'Opera exclusivamente sobre agregados numéricos sin PII.',
  },
  {
    numero: 8,
    codigo: 'AG-08',
    nombre: 'Auditor de Cumplimiento y Gobernanza (Ley 8968)',
    es_chatbot: false,
    roles_permitidos: ['Administrador', 'Auditor'],
    proposito: 'Evalúa consentimientos, solicitudes de baja y bitácoras frente a la Ley N.º 8968.',
    proteccion_datos: 'Revisa metadatos agregados sin exponer contraseñas, tokens ni PII.',
  },
]);

const JERARQUIA_ROLES = {
  Cliente: 10,
  Auditor: 40,
  Colaborador: 50,
  Administrador: 100,
};

async function ejecutarAg01Factura({ contexto }) {
  return analizarFactura({
    texto_factura: contexto.texto_factura || '',
    nombre_archivo: contexto.nombre_archivo || null,
    tipo_mime: contexto.tipo_mime || null,
    emisor: contexto.emisor || null,
  });
}

const STOPWORDS_ES = new Set([
  'para', 'como', 'con', 'del', 'las', 'los', 'una', 'uno', 'unos', 'unas', 'que', 'por',
  'este', 'esta', 'estos', 'estas', 'sobre', 'entre', 'cual', 'cuales', 'donde', 'cuando',
  'tiene', 'tienen', 'puede', 'pueden', 'sobre', 'hacia', 'desde', 'hasta', 'segun',
]);

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokenizarConsulta(consulta) {
  return Array.from(
    new Set(
      normalizarTexto(consulta)
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !STOPWORDS_ES.has(t))
    )
  );
}

function dividirEnChunks(texto, maxLen = 420) {
  const limpio = String(texto || '').trim();
  if (!limpio) return [];
  const parrafos = limpio.split(/\n{2,}|(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ])/).filter((p) => p.trim());
  const chunks = [];
  let actual = '';
  for (const parrafo of parrafos) {
    if ((actual + ' ' + parrafo).trim().length <= maxLen) {
      actual = (actual ? `${actual} ` : '') + parrafo.trim();
    } else {
      if (actual) chunks.push(actual);
      actual = parrafo.trim().slice(0, maxLen);
    }
  }
  if (actual) chunks.push(actual);
  return chunks.length ? chunks : [limpio.slice(0, maxLen)];
}

function puntuarChunksDocumento(doc, terminos) {
  const tituloNorm = normalizarTexto(doc.titulo);
  const categoriaNorm = normalizarTexto(doc.categoria_doc);
  const chunks = dividirEnChunks(doc.contenido_texto);

  let mejorChunk = chunks[0] || '';
  let mejorScore = 0;

  for (const chunk of chunks) {
    const chunkNorm = normalizarTexto(chunk);
    let score = 0;
    for (const termino of terminos) {
      if (chunkNorm.includes(termino)) score += 2;
      if (tituloNorm.includes(termino)) score += 1.5;
      if (categoriaNorm.includes(termino)) score += 0.5;
    }
    if (score > mejorScore) {
      mejorScore = score;
      mejorChunk = chunk;
    }
  }

  return { score: mejorScore, fragmento: mejorChunk };
}

async function ejecutarAg02Rag({ id_empresa, contexto, roles }) {
  const nivel = roles.reduce((max, rol) => Math.max(max, JERARQUIA_ROLES[rol] || 0), 0);
  const consulta = String(contexto.consulta || '').trim();
  const terminos = tokenizarConsulta(consulta);

  const documentos = await DocumentoRag.findAll({
    where: { id_empresa, activo: true },
    attributes: ['id_documento', 'titulo', 'categoria_doc', 'rol_minimo_acceso', 'contenido_texto', 'fuente_referencia'],
    limit: 200,
  });

  const permitidos = documentos.filter((doc) => nivel >= (JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100));
  const coincidencias = permitidos
    .map((doc) => {
      const { score, fragmento } = puntuarChunksDocumento(doc, terminos);
      return {
        id_documento: doc.id_documento,
        titulo: doc.titulo,
        categoria_doc: doc.categoria_doc,
        fuente_referencia: doc.fuente_referencia,
        cita: `[${doc.titulo}] (${doc.categoria_doc}${doc.fuente_referencia ? ` - ${doc.fuente_referencia}` : ''})`,
        score,
        fragmento: score > 0 ? fragmento : null,
      };
    })
    .filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const datos = { consulta, documentos_autorizados: permitidos.length, coincidencias };
  return {
    datos,
    fallback: coincidencias.length
      ? `Fuentes (${coincidencias.length}): ${coincidencias.map((d) => d.cita).join(' | ')}. Extracto principal: ${coincidencias[0].fragmento || ''}`
      : 'No se encontraron documentos autorizados para su rol que coincidan con la consulta.',
  };
}

async function ejecutarAg03Campanas({ id_empresa, contexto }) {
  const idea = String(
    contexto.idea || contexto.nota || contexto.consulta || contexto.descripcion || ''
  ).trim();
  const canal = String(contexto.canal || 'WhatsApp, Instagram y Correo').trim();
  const publico = String(contexto.publico_objetivo || 'Clientes actuales y potenciales en Costa Rica').trim();
  const tono = String(contexto.tono || 'Cercano, claro y orientado a conversión').trim();
  const objetivo = String(contexto.objetivo || 'Atraer clientes y generar ventas medibles').trim();

  if (!idea) {
    const error = new Error('Indica una idea o tema central para que AG-03 genere la campaña completa.');
    error.code = 'IDEA_CAMPANA_REQUERIDA';
    error.status = 400;
    throw error;
  }

  const items = await ItemCatalogo.findAll({
    where: { id_empresa, activo: true },
    attributes: ['sku', 'nombre', 'precio_venta_actual', 'costo_promedio_ponderado', 'stock_actual'],
    order: [['stock_actual', 'DESC']],
    limit: 6,
  });

  const candidatos = items.slice(0, 3).map((i) => ({
    sku: i.sku,
    nombre: i.nombre,
    precio_crc: Number(i.precio_venta_actual),
    stock: Number(i.stock_actual),
  }));

  const datos = {
    idea_usuario: idea,
    canal,
    publico_objetivo: publico,
    tono,
    objetivo,
    productos_destacados: candidatos,
  };

  const ofertaCatalogo = candidatos.length
    ? candidatos
        .map((p) => `- ${p.nombre} (SKU ${p.sku}) a ₡${p.precio_crc.toLocaleString('es-CR')} (${p.stock} uds. disponibles)`)
        .join('\n')
    : '- Oferta basada directamente en la idea proporcionada.';

  return {
    datos,
    fallback: [
      `1. CONCEPTO CREATIVO: "${idea}"`,
      `2. OBJETIVO Y PÚBLICO: ${objetivo} | Público: ${publico} | Tono: ${tono}`,
      `3. PRODUCTOS / OFERTA:\n${ofertaCatalogo}`,
      `4. COPY WHATSAPP:\n"¡Hola! ${idea}. Aprovecha esta oportunidad pensada para ti por ${canal}. Escríbenos hoy para apartar el tuyo."`,
      `5. COPY REDES SOCIALES (IG/FB):\n"${idea} ✨ Descubre cómo ahorrar y recibir atención inmediata. ¡Contáctanos por mensaje directo!"`,
      `6. ASUNTO DE CORREO: "Novedad especial: ${idea.slice(0, 60)}"`,
      `7. PLAN DE ACCIÓN (3 DÍAS): Día 1 lanzamiento y estados; Día 2 testimonios/beneficios; Día 3 cierre de urgencia.`,
      `8. CTA Y MÉTRICAS: Botón "Solicitar ahora" | KPIs: clics, mensajes iniciados y tasa de cierre.`,
    ].join('\n\n'),
  };
}

async function ejecutarAg04Contable({ id_empresa, contexto }) {
  const ahora = new Date();
  const inicio = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const [gastos, categorias] = await Promise.all([
    GastoOperativo.findAll({
      where: { id_empresa, fecha_gasto: { [Op.gte]: inicio } },
      attributes: ['id_gasto', 'id_categoria', 'descripcion', 'monto', 'fecha_gasto'],
      limit: 500,
    }),
    CategoriaOperativa.findAll({
      where: { id_empresa, tipo: 'GASTO' },
      attributes: ['id_categoria', 'nombre', 'presupuesto_mensual', 'umbral_desviacion_pct'],
    }),
  ]);

  const descripcionSegura = seudonimizarTexto(contexto.descripcion || '');
  const acumulados = new Map();
  for (const g of gastos) {
    acumulados.set(g.id_categoria, (acumulados.get(g.id_categoria) || 0) + Number(g.monto));
  }

  const desviaciones = categorias
    .map((c) => {
      const acum = acumulados.get(c.id_categoria) || 0;
      const lim = Number(c.presupuesto_mensual) * (1 + Number(c.umbral_desviacion_pct) / 100);
      return { categoria: c.nombre, acumulado: acum, limite: lim, excedente: Math.max(0, acum - lim) };
    })
    .filter((d) => d.excedente > 0);

  const datos = {
    consulta_gasto: { descripcion: descripcionSegura, monto: Number(contexto.monto || 0) },
    desviaciones_mes: desviaciones,
    alerta_generada: false,
  };

  if (desviaciones.length > 0 && AlertaAnomalia && typeof AlertaAnomalia.create === 'function') {
    try {
      const mayor = desviaciones[0];
      await AlertaAnomalia.create({
        id_empresa,
        tipo_alerta: 'GASTO_ATIPICO',
        severidad: 'ALTA',
        mensaje: `[AG-04 Automático] Desviación presupuestaria en ${mayor.categoria}: excedente ₡${mayor.excedente.toFixed(2)}.`,
        estado: 'ABIERTA',
      });
      datos.alerta_generada = true;
    } catch {
      // No interrumpir análisis si la tabla de alertas no está disponible en pruebas unitarias
    }
  }

  return {
    datos,
    fallback: desviaciones.length
      ? `Se detectaron ${desviaciones.length} categorías sobre umbral (mayor: ${desviaciones[0].categoria}, excedente ₡${desviaciones[0].excedente.toFixed(2)}).`
      : 'Clasificación contable lista. Sin desviaciones presupuestarias en el mes actual.',
  };
}

async function ejecutarAg05Talento({ contexto }) {
  const textoLimpio = eliminarContactoPii(contexto.perfil_o_metricas || 'Carga operativa estándar');
  const datos = { resumen_sin_pii: textoLimpio.slice(0, 1500), area: contexto.area || 'Operaciones' };

  return {
    datos,
    fallback: `Evaluación operativa para ${datos.area} (PII eliminada): priorizar balanceo de turnos en picos de venta y capacitación en control de inventario CPP.`,
  };
}

async function ejecutarAg06Soporte({ contexto }) {
  const mensaje = eliminarContactoPii(contexto.mensaje_cliente || '');
  const urgente = /urgente|reclamo|error|cobro|dañado|molesto/i.test(mensaje);
  const urgencia = urgente ? 'ALTA' : 'MEDIA';
  const sentimiento = urgente ? 'NEGATIVO' : 'NEUTRO';

  const datos = { mensaje_minimizado: mensaje.slice(0, 800), urgencia, sentimiento };
  return {
    datos,
    fallback: `[Urgencia: ${urgencia} | Sentimiento: ${sentimiento}] Borrador: Estimado(a) cliente, agradecemos su contacto. Estamos revisando su caso con prioridad para brindarle una solución pronta.`,
  };
}

async function ejecutarAg07Margenes({ id_empresa }) {
  return analizarMargenes({ id_empresa });
}

async function ejecutarAg08Gobernanza({ id_empresa }) {
  // Todo conteo se limita a la empresa del solicitante (aislamiento multiempresa).
  const filtroEmpresa = [{ model: Usuario, as: 'usuario', attributes: [], required: true, where: { id_empresa } }];
  const [totalConsentimientos, solicitudesPendientes, eventosAuditoria] = await Promise.all([
    ConsentimientoLegal.count({ include: filtroEmpresa }),
    SolicitudEliminacionDatos.count({ where: { estado: 'PENDIENTE' }, include: filtroEmpresa }),
    BitacoraAuditoriaAcceso.count({ where: { id_empresa } }),
  ]);

  const datos = {
    normativa: 'Ley N.º 8968 Costa Rica',
    consentimientos_registrados: totalConsentimientos,
    solicitudes_baja_pendientes: solicitudesPendientes,
    eventos_auditoria_empresa: eventosAuditoria,
  };

  return {
    datos,
    fallback: `Matriz Ley N.º 8968: ${totalConsentimientos} consentimientos con hash SHA-256, ${solicitudesPendientes} solicitudes pendientes y ${eventosAuditoria} eventos auditados en bitácora.`,
  };
}

const ANALISTAS = {
  1: ejecutarAg01Factura,
  2: ejecutarAg02Rag,
  3: ejecutarAg03Campanas,
  4: ejecutarAg04Contable,
  5: ejecutarAg05Talento,
  6: ejecutarAg06Soporte,
  7: ejecutarAg07Margenes,
  8: ejecutarAg08Gobernanza,
};

// AG-04, AG-05 y AG-07 son procesos 100% automáticos: no tienen modo chatbot
// ni memoria conversacional (no reciben ni guardan historial de chat).
const ANALISTAS_AUTONOMOS = new Set([4, 5, 7]);

function listarAgentes() {
  return AGENTES.map((ag) => ({
    ...ag,
    tipo_ejecucion: ag.es_chatbot ? 'CHATBOT' : 'PROCESO_AUTOMATICO',
  }));
}

async function ejecutarProcesosAutomaticos({ id_empresa, id_usuario, roles = [], agentes = [4, 7, 8] }) {
  const numeros = Array.isArray(agentes) && agentes.length ? agentes.map(Number) : [4, 7, 8];
  const automaticos = AGENTES.filter(
    (ag) => !ag.es_chatbot && numeros.includes(ag.numero) && roles.some((r) => ag.roles_permitidos.includes(r))
  );

  const resultados = [];
  for (const ag of automaticos) {
    const res = await ejecutarAgente({
      numero: ag.numero,
      id_empresa,
      id_usuario,
      contexto: { modo: 'PROCESO_AUTOMATICO' },
      roles,
    });
    resultados.push(res);
  }

  return {
    total_ejecutados: resultados.length,
    exitosos: resultados.filter((r) => r.estado_ejecucion !== 'FALLIDA').length,
    resultados,
  };
}

async function listarBitacora({ id_empresa, limite = 50 }) {
  return BitacoraAgenteIA.findAll({
    where: { id_empresa },
    order: [['ejecutada_en', 'DESC']],
    limit: Math.min(Math.max(Number(limite) || 50, 1), 200),
  });
}

async function cargarMemoriaAgente({ id_empresa, id_usuario = null, numero_agente, limite = 6 }) {
  if (!MemoriaAgenteIA || typeof MemoriaAgenteIA.findAll !== 'function') {
    return [];
  }
  try {
    const where = {
      id_empresa,
      numero_agente: Number(numero_agente),
      activo: true,
    };
    if (id_usuario) {
      where.id_usuario = id_usuario;
    }
    const registros = await MemoriaAgenteIA.findAll({
      where,
      order: [['creado_en', 'DESC']],
      limit: limite,
    });
    return registros
      .slice()
      .reverse()
      .map((m) => ({
        role: m.rol_mensaje === 'user' || m.rol_mensaje === 'assistant' ? m.rol_mensaje : 'assistant',
        content: String(m.contenido || ''),
      }))
      .filter((m) => m.content.trim().length > 0);
  } catch {
    return [];
  }
}

async function guardarMemoriaAgente({
  id_empresa,
  id_usuario = null,
  numero_agente,
  rol_mensaje = 'assistant',
  clave_memoria = 'contexto_conversacion',
  contenido,
  metadatos = null,
}) {
  if (!MemoriaAgenteIA || typeof MemoriaAgenteIA.create !== 'function') {
    return null;
  }
  const textoSeguro = seudonimizarTexto(String(contenido || '')).trim();
  if (!textoSeguro) return null;

  try {
    return await MemoriaAgenteIA.create({
      id_empresa,
      id_usuario,
      numero_agente: Number(numero_agente),
      clave_memoria: String(clave_memoria || 'contexto_conversacion').slice(0, 120),
      rol_mensaje,
      contenido: textoSeguro.slice(0, 4000),
      metadatos,
      activo: true,
      creado_en: new Date(),
      actualizado_en: new Date(),
    });
  } catch {
    return null;
  }
}

async function ejecutarAgente({ numero, id_empresa, id_usuario, contexto = {}, roles = [] }) {
  const agente = AGENTES.find((item) => item.numero === Number(numero));
  if (!agente) {
    const error = new Error('Agente no encontrado');
    error.code = 'AGENTE_NO_ENCONTRADO';
    throw error;
  }

  const autorizado = roles.some((r) => agente.roles_permitidos.includes(r));
  if (!autorizado) {
    const error = new Error('Rol no autorizado para este agente');
    error.code = 'ROL_NO_AUTORIZADO';
    throw error;
  }

  const inicio = Date.now();
  let estado = 'EXITOSA';
  let proveedor = 'pendiente';
  let tokens = 0;
  let diagnostico;
  let datos = {};
  let codigoHttp = 200;
  let errorCodigo = null;

  let memoriaTurnos = 0;
  const esAnalistaAutonomo = ANALISTAS_AUTONOMOS.has(agente.numero);

  try {
    const [analisis, historial] = await Promise.all([
      ANALISTAS[agente.numero]({ id_empresa, contexto, roles }),
      !esAnalistaAutonomo && typeof cargarMemoriaAgente === 'function'
        ? cargarMemoriaAgente({ id_empresa, id_usuario, numero_agente: agente.numero })
        : Promise.resolve([]),
    ]);
    datos = analisis.datos;
    memoriaTurnos = historial.length;

    const historialMemoria = esAnalistaAutonomo
      ? []
      : await cargarMemoriaAgente({
          id_empresa,
          id_usuario,
          numero_agente: agente.numero,
          limite: 6,
        });

    const sistemaPrompt =
      agente.numero === 3
        ? `Eres ${agente.nombre} (${agente.codigo}) de MargenVivoCR. A partir de la idea del usuario debes generar una campaña comercial completa en español con: 1) Concepto creativo y nombre de campaña, 2) Público objetivo y propuesta de valor, 3) Copy listo para WhatsApp, Redes Sociales y Correo, 4) Plan de publicación de 3 días, 5) Llamado a la acción (CTA), hashtags y KPIs. Si hay productos destacados en datos, intégralos sin inventar precios.`
        : `Eres ${agente.nombre} (${agente.codigo}) de MargenVivoCR. ${agente.proposito} Responde en español, de forma concreta y sin inventar datos.`;

    const respuesta = await consultarModelo({
      sistema: sistemaPrompt,
      usuario: JSON.stringify(datos),
      historial: historialMemoria,
    });

    diagnostico = respuesta.texto;
    proveedor = respuesta.proveedor;
    tokens = respuesta.tokens;
    estado = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';

    if (!esAnalistaAutonomo) {
      await guardarMemoriaAgente({
        id_empresa,
        id_usuario,
        numero_agente: agente.numero,
        rol_mensaje: 'user',
        clave_memoria: `entrada_${agente.codigo.toLowerCase()}`,
        contenido: JSON.stringify(contexto && Object.keys(contexto).length ? contexto : datos).slice(0, 1200),
      });
      await guardarMemoriaAgente({
        id_empresa,
        id_usuario,
        numero_agente: agente.numero,
        rol_mensaje: 'assistant',
        clave_memoria: `respuesta_${agente.codigo.toLowerCase()}`,
        contenido: diagnostico,
        metadatos: { proveedor_modelo: proveedor, estado_ejecucion: estado },
      });
    }
  } catch (err) {
    estado = 'FALLIDA';
    proveedor = err?.proveedor || 'error-proveedor';
    diagnostico = err?.message || 'No fue posible completar el análisis del agente.';
    codigoHttp = err?.status || 502;
    errorCodigo = err?.code || 'IA_ERROR';
  }

  const resultado = {
    numero_agente: agente.numero,
    codigo_agente: agente.codigo,
    nombre_agente: agente.nombre,
    es_chatbot: agente.es_chatbot,
    proveedor_modelo: proveedor,
    diagnostico,
    datos,
    tokens_consumidos: tokens,
    latencia_ms: Date.now() - inicio,
    memoria_turnos: memoriaTurnos,
    estado_ejecucion: estado,
    ...(errorCodigo ? { codigo_error: errorCodigo, codigo_http: codigoHttp } : {}),
  };

  await registrarEjecucion({
    id_empresa,
    id_usuario: id_usuario || null,
    numero_agente: agente.numero,
    nombre_agente: agente.nombre,
    proveedor_modelo: proveedor,
    resumen_entrada: resumenSeguro({ id_empresa, contexto }),
    resumen_salida: resumenSeguro(resultado),
    tokens_consumidos: tokens,
    estado_ejecucion: estado,
  });

  return resultado;
}

module.exports = {
  listarAgentes,
  listarBitacora,
  ejecutarAgente,
  ejecutarProcesosAutomaticos,
  cargarMemoriaAgente,
  guardarMemoriaAgente,
  normalizarTexto,
  tokenizarConsulta,
  puntuarChunksDocumento,
};
