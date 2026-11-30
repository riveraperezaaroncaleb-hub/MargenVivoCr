'use strict';

const axios = require('axios');
const { Op } = require('sequelize');
const {
  Empresa,
  ItemCatalogo,
  GastoOperativo,
  CategoriaOperativa,
  DocumentoRag,
  BitacoraAgenteIA,
} = require('../models');

const AGENTES = Object.freeze([
  {
    numero: 1,
    nombre: 'Agente de márgenes',
    proposito: 'Detecta ítems cuyo margen está por debajo del umbral de la empresa.',
  },
  {
    numero: 2,
    nombre: 'Agente de inventario y runway',
    proposito: 'Prioriza reposición de ítems con cobertura crítica.',
  },
  {
    numero: 3,
    nombre: 'Agente de fugas presupuestarias',
    proposito: 'Detecta categorías de gasto que superan presupuesto y desviación permitida.',
  },
  {
    numero: 4,
    nombre: 'Agente RAG de conocimiento interno',
    proposito: 'Recupera documentos internos autorizados por rol para responder consultas.',
  },
]);

const JERARQUIA_ROLES = {
  Cliente: 10,
  Auditor: 40,
  Colaborador: 50,
  Administrador: 100,
};

function resumenSeguro(valor) {
  const texto = typeof valor === 'string' ? valor : JSON.stringify(valor || {});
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
  } catch (_) {
    return { texto: fallback, tokens: 0, proveedor: 'heuristica-local', parcial: true };
  }
}

async function analizarMargenes({ id_empresa }) {
  const empresa = await Empresa.findByPk(id_empresa, { attributes: ['umbral_alerta_margen'] });
  const umbral = Number(empresa?.umbral_alerta_margen) || 15;

  const items = await ItemCatalogo.findAll({
    where: { id_empresa },
    attributes: ['id_item', 'sku', 'nombre', 'precio_venta_actual', 'costo_promedio_ponderado', 'stock_actual'],
    limit: 200,
  });

  const bajoUmbral = items
    .map((item) => {
      const precio = Number(item.precio_venta_actual);
      const costo = Number(item.costo_promedio_ponderado);
      const margen = precio > 0 ? ((precio - costo) / precio) * 100 : 0;
      return {
        id_item: item.id_item,
        sku: item.sku,
        nombre: item.nombre,
        margen_pct: Number(margen.toFixed(2)),
        stock_actual: Number(item.stock_actual),
      };
    })
    .filter((item) => item.margen_pct < umbral)
    .sort((a, b) => a.margen_pct - b.margen_pct)
    .slice(0, 10);

  const datos = {
    umbral_pct: umbral,
    items_analizados: items.length,
    items_bajo_umbral: bajoUmbral,
  };

  return {
    datos,
    fallback: bajoUmbral.length
      ? `Se detectaron ${bajoUmbral.length} ítems bajo el umbral de ${umbral}%. Prioridad: ${bajoUmbral
          .slice(0, 3)
          .map((i) => `${i.nombre} (${i.margen_pct}%)`)
          .join(', ')}. Revise costo CPP, precio de venta y descuentos aplicados.`
      : `Ninguno de los ${items.length} ítems analizados está bajo el umbral de ${umbral}%.`,
  };
}

async function analizarInventario({ id_empresa }) {
  const items = await ItemCatalogo.findAll({
    where: { id_empresa },
    attributes: ['id_item', 'sku', 'nombre', 'tipo_item', 'stock_actual', 'dias_cobertura_estimados', 'costo_promedio_ponderado'],
    limit: 200,
  });

  const criticos = items
    .filter((item) => item.tipo_item !== 'SERVICIO')
    .map((item) => ({
      id_item: item.id_item,
      sku: item.sku,
      nombre: item.nombre,
      dias_cobertura: Number(item.dias_cobertura_estimados) || 0,
      stock_actual: Number(item.stock_actual),
      costo_unitario: Number(item.costo_promedio_ponderado),
    }))
    .filter((item) => item.dias_cobertura < 7)
    .sort((a, b) => a.dias_cobertura - b.dias_cobertura)
    .slice(0, 10);

  const datos = { items_analizados: items.length, items_con_runway_critico: criticos };

  return {
    datos,
    fallback: criticos.length
      ? `${criticos.length} ítems tienen menos de 7 días de cobertura. Reposición urgente: ${criticos
          .slice(0, 3)
          .map((i) => `${i.nombre} (${i.dias_cobertura} días)`)
          .join(', ')}.`
      : 'Todos los ítems evaluados tienen cobertura igual o superior a 7 días.',
  };
}

async function analizarGastos({ id_empresa, contexto }) {
  const ahora = new Date();
  const anio = Number(contexto.anio) || ahora.getUTCFullYear();
  const mes = Number(contexto.mes) || ahora.getUTCMonth() + 1;
  const inicio = `${anio}-${String(mes).padStart(2, '0')}-01`;
  const fin = new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);

  const [gastos, categorias] = await Promise.all([
    GastoOperativo.findAll({
      where: { id_empresa, fecha_gasto: { [Op.between]: [inicio, fin] } },
      attributes: ['id_gasto', 'id_categoria', 'descripcion', 'monto'],
      limit: 1000,
    }),
    CategoriaOperativa.findAll({
      where: { id_empresa, tipo: 'GASTO' },
      attributes: ['id_categoria', 'nombre', 'presupuesto_mensual', 'umbral_desviacion_pct'],
    }),
  ]);

  const acumulados = new Map();
  for (const gasto of gastos) {
    const id = Number(gasto.id_categoria);
    acumulados.set(id, (acumulados.get(id) || 0) + Number(gasto.monto));
  }

  const desviaciones = categorias
    .map((categoria) => {
      const monto = acumulados.get(Number(categoria.id_categoria)) || 0;
      const presupuesto = Number(categoria.presupuesto_mensual);
      const limite = presupuesto * (1 + Number(categoria.umbral_desviacion_pct) / 100);
      return {
        id_categoria: categoria.id_categoria,
        nombre: categoria.nombre,
        presupuesto: Number(presupuesto.toFixed(2)),
        acumulado: Number(monto.toFixed(2)),
        limite: Number(limite.toFixed(2)),
        excedente: Number(Math.max(0, monto - limite).toFixed(2)),
      };
    })
    .filter((item) => item.excedente > 0)
    .sort((a, b) => b.excedente - a.excedente)
    .slice(0, 10);

  const datos = { periodo: `${anio}-${String(mes).padStart(2, '0')}`, gastos_analizados: gastos.length, desviaciones };

  return {
    datos,
    fallback: desviaciones.length
      ? `Se detectaron ${desviaciones.length} fugas presupuestarias. Mayor desviación: ${desviaciones[0].nombre} por ₡${desviaciones[0].excedente}.`
      : `No hay fugas presupuestarias en ${datos.periodo} con los umbrales configurados.`,
  };
}

function extraerFragmento(texto, termino) {
  const indice = termino ? texto.toLowerCase().indexOf(termino.toLowerCase()) : -1;
  const inicio = indice >= 0 ? Math.max(0, indice - 120) : 0;
  return texto.slice(inicio, inicio + 420);
}

async function analizarRag({ id_empresa, contexto, roles }) {
  const nivel = roles.reduce((max, rol) => Math.max(max, JERARQUIA_ROLES[rol] || 0), 0);
  const consulta = String(contexto.consulta || '').trim();
  const terminos = consulta.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);

  const documentos = await DocumentoRag.findAll({
    where: { id_empresa, activo: true },
    attributes: ['id_documento', 'titulo', 'categoria_doc', 'rol_minimo_acceso', 'contenido_texto', 'fuente_referencia'],
    limit: 200,
  });

  const permitidos = documentos.filter(
    (doc) => nivel >= (JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100)
  );

  const coincidencias = permitidos
    .map((doc) => {
      const texto = doc.contenido_texto.toLowerCase();
      const score = terminos.reduce((total, termino) => total + (texto.includes(termino) ? 1 : 0), 0);
      return {
        id_documento: doc.id_documento,
        titulo: doc.titulo,
        categoria_doc: doc.categoria_doc,
        rol_minimo_acceso: doc.rol_minimo_acceso,
        fuente_referencia: doc.fuente_referencia,
        score,
        fragmento: score > 0 ? extraerFragmento(doc.contenido_texto, terminos[0]) : null,
      };
    })
    .filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const datos = {
    consulta,
    documentos_autorizados: permitidos.length,
    coincidencias,
  };

  return {
    datos,
    fallback: coincidencias.length
      ? `Se encontraron ${coincidencias.length} documentos relevantes: ${coincidencias
          .map((d) => d.titulo)
          .join('; ')}.`
      : 'No se encontraron documentos autorizados que coincidan con la consulta.',
  };
}

const ANALISTAS = {
  1: analizarMargenes,
  2: analizarInventario,
  3: analizarGastos,
  4: analizarRag,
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
      sistema: `Eres ${agente.nombre} de MargenVivoCR. ${agente.proposito} Responde en español, de forma concreta y accionable. No inventes datos fuera del contexto.`,
      usuario: JSON.stringify(datos),
      fallback: analisis.fallback,
    });

    diagnostico = respuesta.texto;
    proveedor = respuesta.proveedor;
    tokens = respuesta.tokens;
    estado = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';
  } catch (_) {
    estado = 'FALLIDA';
    diagnostico = 'No fue posible completar el análisis del agente.';
  }

  const resultado = {
    numero_agente: agente.numero,
    nombre_agente: agente.nombre,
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
