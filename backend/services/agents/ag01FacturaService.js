'use strict';

const { enmascararIban, seudonimizarTexto } = require('../../utils/piiSanitizer');
const { logAccess } = require('../../utils/auditLogger');
const { cargarMemoriaAgente, consultarModelo, registrarEjecucion } = require('./shared/iaModeloService');

const AG01 = Object.freeze({
  numero: 1,
  codigo: 'AG-01',
  nombre: 'Extractor de Facturas y Comprobantes',
  es_chatbot: false,
  roles_permitidos: ['Administrador', 'Colaborador'],
  proposito: 'Extrae emisor, cédula, fecha, líneas, impuestos y total desde OCR/XML/PDF de facturas.',
  proteccion_datos: 'Enmascara cuentas IBAN antes de enviar el texto al modelo.',
});

function normalizarNumero(valor) {
  if (valor === null || valor === undefined) return 0;
  const texto = String(valor).replace(/[^\d.,-]/g, '').replace(/,/g, '');
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : 0;
}

function leerTag(xml, tag) {
  const coincide = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return coincide ? coincide[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : null;
}

function parsearXml(texto) {
  const lineas = Array.from(texto.matchAll(/<LineaDetalle>([\s\S]*?)<\/LineaDetalle>/gi)).map((bloque) => ({
    descripcion: leerTag(bloque[1], 'Descripcion'),
    cantidad: normalizarNumero(leerTag(bloque[1], 'Cantidad')),
    precio_unitario: normalizarNumero(leerTag(bloque[1], 'PrecioUnitario')),
    subtotal: normalizarNumero(leerTag(bloque[1], 'SubTotal') || leerTag(bloque[1], 'MontoTotalLinea')),
  }));

  return {
    emisor: leerTag(texto, 'NombreEmisor') || leerTag(texto, 'Nombre') || null,
    identificacion_emisor: leerTag(texto, 'IdentificacionEmisor') || leerTag(texto, 'Identificacion') || null,
    fecha_emision: leerTag(texto, 'FechaEmision') || null,
    numero_factura: leerTag(texto, 'NumeroFactura') || null,
    impuestos: normalizarNumero(leerTag(texto, 'TotalImpuesto')),
    total: normalizarNumero(leerTag(texto, 'TotalComprobante') || leerTag(texto, 'Total')),
    lineas,
  };
}

function parsearTexto(texto) {
  const emisorMatch = texto.match(/(?:emisor|proveedor|emitido por)\s*[:\-]\s*([^\n]+)/i);
  const cedulaMatch = texto.match(/\b(\d-\d{3}-\d{6}|\d-\d{4}-\d{4}|\d{9,12})\b/);
  const fechaMatch = texto.match(/\b(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/);
  const totalMatch = texto.match(/(?:total\s+a\s+pagar|total|monto\s+total)\s*[:\-]?\s*[₡$]?\s*([\d.,]+)/i);
  const impuestoMatch = texto.match(/(?:iva|impuesto)\s*[:\-]?\s*[₡$]?\s*([\d.,]+)/i);
  const numeroMatch = texto.match(/(?:factura|comprobante|n[úu]mero)\s*[:\-#]?\s*([A-Z0-9-]{4,30})/i);

  const lineas = [];
  const patronLinea = /^\s*(\d{1,3})\s+(.{2,60}?)\s+(\d+(?:[.,]\d+)?)\s*(?:x|@)\s*([₡$]?\s*[\d.,]+)\s+([₡$]?\s*[\d.,]+)\s*$/gim;
  for (const coincidencia of texto.matchAll(patronLinea)) {
    lineas.push({
      descripcion: coincidencia[2].trim(),
      cantidad: normalizarNumero(coincidencia[3]),
      precio_unitario: normalizarNumero(coincidencia[4]),
      subtotal: normalizarNumero(coincidencia[5]),
    });
  }

  return {
    emisor: emisorMatch ? emisorMatch[1].trim() : null,
    identificacion_emisor: cedulaMatch ? cedulaMatch[1] : null,
    fecha_emision: fechaMatch ? fechaMatch[1] : null,
    numero_factura: numeroMatch ? numeroMatch[1] : null,
    impuestos: impuestoMatch ? normalizarNumero(impuestoMatch[1]) : 0,
    total: totalMatch ? normalizarNumero(totalMatch[1]) : 0,
    lineas,
  };
}

function analizarFactura({ texto_factura = '', nombre_archivo = null, tipo_mime = null, emisor = null } = {}) {
  const textoSeguro = enmascararIban(String(texto_factura || ''));
  const esXml = /<\?xml|<Factura|<NotaCredito|<Comprobante/i.test(textoSeguro.slice(0, 500));
  const extraido = esXml ? parsearXml(textoSeguro) : parsearTexto(textoSeguro);

  const datos = {
    emisor: emisor || extraido.emisor,
    identificacion_emisor: extraido.identificacion_emisor,
    fecha_emision: extraido.fecha_emision,
    numero_factura: extraido.numero_factura,
    moneda: /USD|\$/.test(textoSeguro) ? 'USD' : 'CRC',
    subtotal: Number((extraido.total - extraido.impuestos).toFixed(2)),
    impuestos: extraido.impuestos,
    total: extraido.total,
    lineas: extraido.lineas,
    nombre_archivo,
    tipo_mime,
    formato_origen: esXml ? 'XML' : 'OCR',
    texto_sanitizado_preview: seudonimizarTexto(textoSeguro.slice(0, 600)),
    campos_detectados: [
      'emisor',
      'identificacion_emisor',
      'fecha_emision',
      'numero_factura',
      'total',
      'impuestos',
      'lineas',
    ].filter((campo) => (campo === 'lineas' ? extraido.lineas.length > 0 : Boolean(extraido[campo]))),
  };

  const fallback = JSON.stringify({
    emisor: datos.emisor,
    identificacion: datos.identificacion_emisor,
    fecha: datos.fecha_emision,
    numero_factura: datos.numero_factura,
    subtotal: datos.subtotal,
    impuestos: datos.impuestos,
    total: datos.total,
    lineas: datos.lineas,
    nota: 'Cuentas IBAN enmascaradas antes del análisis; campos pendientes de confirmación por el colaborador.',
  });

  return { datos, fallback };
}

async function procesarFactura({
  id_empresa,
  id_usuario = null,
  texto_factura = '',
  nombre_archivo = null,
  tipo_mime = null,
  emisor = null,
}) {
  const inicio = Date.now();
  const { datos, fallback } = analizarFactura({ texto_factura, nombre_archivo, tipo_mime, emisor });

  const historial =
    typeof cargarMemoriaAgente === 'function'
      ? await cargarMemoriaAgente({ id_empresa, id_usuario, numero_agente: AG01.numero })
      : [];
  const respuesta = await consultarModelo({
    sistema: `Eres ${AG01.nombre} (${AG01.codigo}) de MargenVivoCR. ${AG01.proposito} Responde en español, en JSON estructurado y sin inventar datos.`,
    usuario: JSON.stringify(datos),
    historial,
    fallback,
  });

  const estado_ejecucion = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';

  await registrarEjecucion({
    id_empresa,
    id_usuario,
    numero_agente: AG01.numero,
    nombre_agente: AG01.nombre,
    proveedor_modelo: respuesta.proveedor,
    resumen_entrada: { origen: nombre_archivo || 'texto', tipo_mime, campos_detectados: datos.campos_detectados },
    resumen_salida: { diagnostico: respuesta.texto, estado_ejecucion, total: datos.total },
    tokens_consumidos: respuesta.tokens,
    estado_ejecucion,
  });

  await logAccess({
    id_empresa,
    id_usuario,
    tipo_evento: 'AG01_FACTURA_PROCESADA',
    detalle_cambio: {
      codigo_agente: AG01.codigo,
      origen: nombre_archivo || 'texto',
      campos_detectados: datos.campos_detectados,
    },
  });

  return {
    numero_agente: AG01.numero,
    codigo_agente: AG01.codigo,
    es_chatbot: AG01.es_chatbot,
    proveedor_modelo: respuesta.proveedor,
    diagnostico: respuesta.texto,
    datos,
    tokens_consumidos: respuesta.tokens,
    latencia_ms: Date.now() - inicio,
    estado_ejecucion,
  };
}

module.exports = { AG01, analizarFactura, procesarFactura };
