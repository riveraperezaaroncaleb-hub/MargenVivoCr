'use strict';

const axios = require('axios');
const { Op } = require('sequelize');
const {
  Empresa,
  ItemCatalogo,
  GastoOperativo,
  CategoriaOperativa,
  DocumentoRag,
  AlertaAnomalia,
  ConsentimientoLegal,
  SolicitudEliminacionDatos,
  BitacoraAuditoriaAcceso,
  BitacoraAgenteIA,
} = require('../models');
const { enmascararIban, eliminarContactoPii, seudonimizarTexto } = require('../utils/piiSanitizer');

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

function resumenSeguro(valor) {
  const texto = seudonimizarTexto(typeof valor === 'string' ? valor : JSON.stringify(valor || {}));
  return texto.length > 4000 ? `${texto.slice(0, 4000)}...` : texto;
}

async function consultarModelo({ sistema, usuario, fallback }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { texto: fallback, tokens: 0, proveedor: 'heuristica-local', parcial: false };
  }

  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const modelo = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  try {
    const { data } = await axios.post(
      `${baseUrl}/chat/completions`,
      {
        model: modelo,
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: usuario },
        ],
        temperature: 0.2,
        max_tokens: Number(process.env.IA_MAX_TOKENS) || 600,
      },
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: Number(process.env.IA_TIMEOUT_MS) || 15000,
      }
    );

    const texto = data?.choices?.[0]?.message?.content?.trim();
    return {
      texto: texto || fallback,
      tokens: Number(data?.usage?.total_tokens) || 0,
      proveedor: `${process.env.IA_PROVIDER || 'openai'}:${modelo}`,
      parcial: !texto,
    };
  } catch {
    return { texto: fallback, tokens: 0, proveedor: 'heuristica-local', parcial: true };
  }
}

async function ejecutarAg01Factura({ contexto }) {
  const textoSeguro = enmascararIban(contexto.texto_factura || '');
  const totalMatch = textoSeguro.match(/(?:total|monto)\s*[:\-]?\s*[₡$]?\s*([\d,.]+)/i);
  const fechaMatch = textoSeguro.match(/\b(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})\b/);
  const cedulaMatch = textoSeguro.match(/\b(\d-\d{3}-\d{6}|\d-\d{4}-\d{4}|\d{9,12})\b/);

  const datos = {
    texto_sanitizado_preview: textoSeguro.slice(0, 600),
    extraccion_preliminar: {
      identificacion_emisor: cedulaMatch ? cedulaMatch[1] : null,
      fecha_detectada: fechaMatch ? fechaMatch[1] : null,
      total_detectado: totalMatch ? totalMatch[1] : null,
    },
  };

  return {
    datos,
    fallback: JSON.stringify(
      {
        emisor: contexto.emisor || 'Por confirmar',
        identificacion: datos.extraccion_preliminar.identificacion_emisor,
        fecha: datos.extraccion_preliminar.fecha_detectada,
        total: datos.extraccion_preliminar.total_detectado,
        nota: 'Cuentas IBAN enmascaradas antes del análisis.',
      },
      null,
      2
    ),
  };
}

function extraerFragmento(texto, termino) {
  const indice = termino ? texto.toLowerCase().indexOf(termino.toLowerCase()) : -1;
  const inicio = indice >= 0 ? Math.max(0, indice - 120) : 0;
  return texto.slice(inicio, inicio + 420);
}

async function ejecutarAg02Rag({ id_empresa, contexto, roles }) {
  const nivel = roles.reduce((max, rol) => Math.max(max, JERARQUIA_ROLES[rol] || 0), 0);
  const consulta = String(contexto.consulta || '').trim();
  const terminos = consulta.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);

  const documentos = await DocumentoRag.findAll({
    where: { id_empresa, activo: true },
    attributes: ['id_documento', 'titulo', 'categoria_doc', 'rol_minimo_acceso', 'contenido_texto', 'fuente_referencia'],
    limit: 200,
  });

  const permitidos = documentos.filter((doc) => nivel >= (JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100));
  const coincidencias = permitidos
    .map((doc) => {
      const texto = doc.contenido_texto.toLowerCase();
      const score = terminos.reduce((total, termino) => total + (texto.includes(termino) ? 1 : 0), 0);
      return {
        id_documento: doc.id_documento,
        titulo: doc.titulo,
        categoria_doc: doc.categoria_doc,
        fuente_referencia: doc.fuente_referencia,
        score,
        fragmento: score > 0 ? extraerFragmento(doc.contenido_texto, terminos[0]) : null,
      };
    })
    .filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const datos = { consulta, documentos_autorizados: permitidos.length, coincidencias };
  return {
    datos,
    fallback: coincidencias.length
      ? `Fuentes encontradas (${coincidencias.length}): ${coincidencias.map((d) => d.titulo).join('; ')}. ${coincidencias[0].fragmento || ''}`
      : 'No se encontraron documentos autorizados para su rol que coincidan con la consulta.',
  };
}

async function ejecutarAg03Campanas({ id_empresa, contexto }) {
  const canal = String(contexto.canal || 'WhatsApp / Redes Sociales');
  const items = await ItemCatalogo.findAll({
    where: { id_empresa, activo: true },
    attributes: ['sku', 'nombre', 'precio_venta_actual', 'costo_promedio_ponderado', 'stock_actual'],
    order: [['stock_actual', 'DESC']],
    limit: 10,
  });

  const candidatos = items.slice(0, 3).map((i) => ({
    sku: i.sku,
    nombre: i.nombre,
    precio_crc: Number(i.precio_venta_actual),
    stock: Number(i.stock_actual),
  }));

  const datos = { canal, productos_destacados: candidatos };
  const primero = candidatos[0];
  return {
    datos,
    fallback: primero
      ? `Campaña para ${canal}: Destaca "${primero.nombre}" (SKU ${primero.sku}) a ₡${primero.precio_crc.toLocaleString('es-CR')}. Stock disponible: ${primero.stock} unidades.`
      : 'No hay ítems activos en catálogo para generar campaña.',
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
  };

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
  const empresa = await Empresa.findByPk(id_empresa, { attributes: ['umbral_alerta_margen'] });
  const umbral = Number(empresa?.umbral_alerta_margen) || 15;

  const [items, alertasAbiertas] = await Promise.all([
    ItemCatalogo.findAll({
      where: { id_empresa },
      attributes: ['id_item', 'sku', 'nombre', 'tipo_item', 'precio_venta_actual', 'costo_promedio_ponderado', 'stock_actual', 'dias_cobertura_estimados'],
      limit: 200,
    }),
    AlertaAnomalia.count({ where: { id_empresa, estado: 'ABIERTA' } }),
  ]);

  const bajoMargen = items
    .map((i) => {
      const p = Number(i.precio_venta_actual);
      const c = Number(i.costo_promedio_ponderado);
      const m = p > 0 ? ((p - c) / p) * 100 : 0;
      return { sku: i.sku, nombre: i.nombre, margen_pct: Number(m.toFixed(2)) };
    })
    .filter((i) => i.margen_pct < umbral)
    .slice(0, 5);

  const runwayCritico = items
    .filter((i) => i.tipo_item !== 'SERVICIO' && Number(i.dias_cobertura_estimados) < 7)
    .map((i) => ({ sku: i.sku, nombre: i.nombre, dias_cobertura: Number(i.dias_cobertura_estimados) }))
    .slice(0, 5);

  const datos = { umbral_pct: umbral, alertas_abiertas: alertasAbiertas, bajo_margen: bajoMargen, runway_critico: runwayCritico };
  return {
    datos,
    fallback: `Diagnóstico ejecutivo: ${bajoMargen.length} ítems bajo margen (${umbral}%), ${runwayCritico.length} con runway < 7 días y ${alertasAbiertas} alertas abiertas.`,
  };
}

async function ejecutarAg08Gobernanza({ id_empresa }) {
  const [totalConsentimientos, solicitudesPendientes, eventosAuditoria] = await Promise.all([
    ConsentimientoLegal.count(),
    SolicitudEliminacionDatos.count({ where: { estado: 'PENDIENTE' } }),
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

function listarAgentes() {
  return AGENTES;
}

async function listarBitacora({ id_empresa, limite = 50 }) {
  return BitacoraAgenteIA.findAll({
    where: { id_empresa },
    order: [['ejecutada_en', 'DESC']],
    limit: Math.min(Math.max(Number(limite) || 50, 1), 200),
  });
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
  let proveedor = 'heuristica-local';
  let tokens = 0;
  let diagnostico;
  let datos = {};

  try {
    const analisis = await ANALISTAS[agente.numero]({ id_empresa, contexto, roles });
    datos = analisis.datos;

    const respuesta = await consultarModelo({
      sistema: `Eres ${agente.nombre} (${agente.codigo}) de MargenVivoCR. ${agente.proposito} Responde en español, de forma concreta y sin inventar datos.`,
      usuario: JSON.stringify(datos),
      fallback: analisis.fallback,
    });

    diagnostico = respuesta.texto;
    proveedor = respuesta.proveedor;
    tokens = respuesta.tokens;
    estado = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';
  } catch {
    estado = 'FALLIDA';
    diagnostico = 'No fue posible completar el análisis del agente.';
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
    estado_ejecucion: estado,
  };

  await BitacoraAgenteIA.create({
    id_empresa,
    id_usuario: id_usuario || null,
    numero_agente: agente.numero,
    nombre_agente: agente.nombre,
    proveedor_modelo: proveedor,
    resumen_entrada: resumenSeguro({ id_empresa, contexto }),
    resumen_salida: resumenSeguro(resultado),
    tokens_consumidos: tokens,
    estado_ejecucion: estado,
    ejecutada_en: new Date(),
  });

  return resultado;
}

module.exports = {
  listarAgentes,
  listarBitacora,
  ejecutarAgente,
};
