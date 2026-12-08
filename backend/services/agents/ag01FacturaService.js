'use strict';

const zlib = require('zlib');
const { BorradorFactura } = require('../../models');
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
  proteccion_datos: 'Enmascara cuentas IBAN y correos electrónicos antes de enviar el texto al modelo.',
});

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IBAN_GENERICO_REGEX = /\b[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]{4}){3,7}(?:[\s-]?[A-Z0-9]{1,4})?\b/g;

function enmascararDatosSensibles(texto) {
  return enmascararIban(String(texto || ''))
    .replace(IBAN_GENERICO_REGEX, '[IBAN_ENMASCARADO]')
    .replace(EMAIL_REGEX, '[CORREO_ENMASCARADO]');
}

function crearErrorFormato(mensaje) {
  const err = new Error(mensaje);
  err.statusCode = 422;
  err.code = 'FORMATO_FACTURA_INVALIDO';
  return err;
}

function decodificarCadenaPdf(raw) {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extraerOperadoresTextoPdf(contenido) {
  const partes = [];
  const matches = contenido.matchAll(/\(([^()]*|\\[()])*\)\s*(?:Tj|')|\[(.*?)\]\s*TJ/gs);
  for (const m of matches) {
    if (m[2] !== undefined) {
      for (const sub of m[2].matchAll(/\(([^()]*|\\[()])*\)/g)) {
        partes.push(decodificarCadenaPdf(sub[0].slice(1, -1)));
      }
    } else if (m[0]) {
      const inner = m[0].replace(/\s*(?:Tj|')$/, '');
      partes.push(decodificarCadenaPdf(inner.slice(1, -1)));
    }
  }
  return partes.join('\n').replace(/[ \t]+/g, ' ').trim();
}

function extraerTextoDePdf(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw crearErrorFormato('El archivo PDF está vacío o dañado.');
  }

  const binario = buffer.toString('latin1');
  const textos = [];

  for (const match of binario.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    const rawStream = Buffer.from(match[1], 'latin1');
    let contenido = '';
    try {
      contenido = zlib.inflateSync(rawStream).toString('latin1');
    } catch {
      contenido = rawStream.toString('latin1');
    }
    const extraido = extraerOperadoresTextoPdf(contenido);
    if (extraido) textos.push(extraido);
  }

  if (textos.length === 0) {
    const directo = extraerOperadoresTextoPdf(binario);
    if (directo) textos.push(directo);
  }

  const resultado = textos.join('\n').trim();
  if (!resultado) {
    // Fallback para PDFs de texto plano o documentos de prueba legibles
    const textoPlano = buffer.toString('utf8').replace(/[^\x20-\x7E\n\r\t\u00C0-\u024F₡]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/emisor|factura|total|fecha|c[eé]dula/i.test(textoPlano)) {
      return textoPlano;
    }
    throw crearErrorFormato(
      'No se pudo extraer texto legible del PDF (puede ser una imagen escaneada sin capa de texto). Pegue el texto OCR o cargue el XML.'
    );
  }
  return resultado;
}

function resolverContenidoDocumento({ texto_factura = '', archivo_base64 = null, nombre_archivo = null, tipo_mime = null } = {}) {
  if (texto_factura && String(texto_factura).trim()) {
    return String(texto_factura);
  }
  if (!archivo_base64) {
    return '';
  }

  const limpio = String(archivo_base64).replace(/^data:[^;]+;base64,/, '').trim();
  const buffer = Buffer.from(limpio, 'base64');
  const esPdf =
    (tipo_mime && /pdf/i.test(tipo_mime)) ||
    (nombre_archivo && /\.pdf$/i.test(nombre_archivo)) ||
    buffer.subarray(0, 4).toString('ascii') === '%PDF';

  return esPdf ? extraerTextoDePdf(buffer) : buffer.toString('utf8');
}

function construirFacturaFormateada(datos) {
  const monedaSimbolo = datos.moneda === 'USD' ? '$' : '₡';
  const lineasTexto = (datos.lineas || []).length
    ? datos.lineas
        .map(
          (l, idx) =>
            `${idx + 1}. ${l.descripcion || 'Concepto'} — Cant: ${l.cantidad} x ${monedaSimbolo}${Number(l.precio_unitario || 0).toLocaleString('es-CR')} = ${monedaSimbolo}${Number(l.subtotal || 0).toLocaleString('es-CR')}`
        )
        .join('\n')
    : 'Sin líneas de detalle desglosadas';

  const resumenLegible = [
    `COMPROBANTE EXTRAÍDO (${datos.formato_origen})`,
    `Emisor: ${datos.emisor || 'No especificado'}`,
    `Cédula: ${datos.cedula || 'No especificada'}`,
    `N.º Factura: ${datos.numero_factura || 'S/N'}`,
    `Fecha: ${datos.fecha || 'No especificada'}`,
    `Moneda: ${datos.moneda}`,
    '',
    'Detalle de líneas:',
    lineasTexto,
    '',
    `Subtotal: ${monedaSimbolo}${Number(datos.subtotal || 0).toLocaleString('es-CR')}`,
    `Impuestos: ${monedaSimbolo}${Number(datos.impuestos || 0).toLocaleString('es-CR')}`,
    `Total: ${monedaSimbolo}${Number(datos.total || 0).toLocaleString('es-CR')}`,
  ].join('\n');

  return {
    encabezado: {
      numero_factura: datos.numero_factura,
      emisor: datos.emisor,
      cedula: datos.cedula,
      fecha: datos.fecha,
      moneda: datos.moneda,
      formato_origen: datos.formato_origen,
      origen_archivo: datos.nombre_archivo || 'texto',
    },
    lineas: datos.lineas,
    totales: {
      subtotal: datos.subtotal,
      impuestos: datos.impuestos,
      total: datos.total,
    },
    resumen_legible: resumenLegible,
  };
}

function normalizarNumero(valor) {
  if (valor === null || valor === undefined) return 0;
  const texto = String(valor).replace(/[^\d.,-]/g, '').replace(/,/g, '');
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : 0;
}

function leerBloque(xml, tag) {
  const coincide = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return coincide ? coincide[1] : null;
}

function leerTag(xml, tag) {
  if (!xml) return null;
  const coincide = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return coincide ? coincide[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : null;
}

function parsearXml(texto) {
  const esDocumentoHacienda = /<(?:FacturaElectronica|TiqueteElectronico|NotaCreditoElectronica|NotaDebitoElectronica|Factura|NotaCredito|Comprobante)\b/i.test(
    texto
  );
  if (!esDocumentoHacienda) {
    throw crearErrorFormato(
      'Formato XML no reconocido. Se esperaba un comprobante electrónico de Hacienda (FacturaElectronica, TiqueteElectronico o NotaCreditoElectronica).'
    );
  }

  const bloqueEmisor = leerBloque(texto, 'Emisor') || texto;
  const lineas = Array.from(texto.matchAll(/<LineaDetalle>([\s\S]*?)<\/LineaDetalle>/gi)).map((bloque) => ({
    descripcion: leerTag(bloque[1], 'Detalle') || leerTag(bloque[1], 'Descripcion'),
    cantidad: normalizarNumero(leerTag(bloque[1], 'Cantidad')),
    precio_unitario: normalizarNumero(leerTag(bloque[1], 'PrecioUnitario')),
    subtotal: normalizarNumero(
      leerTag(bloque[1], 'SubTotal') || leerTag(bloque[1], 'MontoTotalLinea') || leerTag(bloque[1], 'MontoTotal')
    ),
  }));

  return {
    emisor: leerTag(texto, 'NombreEmisor') || leerTag(bloqueEmisor, 'Nombre') || null,
    identificacion_emisor:
      leerTag(texto, 'IdentificacionEmisor') ||
      leerTag(bloqueEmisor, 'Numero') ||
      leerTag(bloqueEmisor, 'Identificacion') ||
      null,
    fecha_emision: leerTag(texto, 'FechaEmision') || null,
    numero_factura: leerTag(texto, 'NumeroConsecutivo') || leerTag(texto, 'NumeroFactura') || leerTag(texto, 'Clave') || null,
    impuestos: normalizarNumero(leerTag(texto, 'TotalImpuesto')),
    total: normalizarNumero(leerTag(texto, 'TotalComprobante') || leerTag(texto, 'Total')),
    lineas,
  };
}

function parsearTexto(texto) {
  const emisorMatch = texto.match(/(?:emisor|proveedor|raz[oó]n\s+social|emitido por)\s*[:\-]\s*([^\n]+)/i);
  const cedulaMatch =
    texto.match(/(?:c[eé]dula(?:\s+jur[ií]dica|\s+f[ií]sica)?|identificaci[oó]n)\s*[:\-]?\s*(\d-\d{3}-\d{6}|\d-\d{4}-\d{4}|\d{9,12})/i) ||
    texto.match(/\b(\d-\d{3}-\d{6}|\d-\d{4}-\d{4}|\d{9,12})\b/);
  const fechaMatch = texto.match(/\b(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/);
  const totalMatch = texto.match(/(?:total\s+a\s+pagar|total\s+comprobante|monto\s+total|total)\s*[:\-]?\s*[₡$]?\s*([\d.,]+)/i);
  const impuestoMatch = texto.match(/(?:iva|impuesto(?:s)?(?:\s+total(?:es)?)?)\s*[:\-]?\s*[₡$]?\s*([\d.,]+)/i);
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

function validarExtraccion(extraido, emisorExplicito, esXml) {
  const tieneEmisor = Boolean(emisorExplicito || extraido.emisor);
  const tieneCedula = Boolean(extraido.identificacion_emisor);
  const tieneFecha = Boolean(extraido.fecha_emision);
  const tieneLineas = extraido.lineas.length > 0;
  const tieneTotal = extraido.total > 0;
  const senales = [tieneEmisor, tieneCedula, tieneFecha, tieneLineas, tieneTotal].filter(Boolean).length;

  if (esXml) {
    if (!tieneLineas && !tieneTotal && !tieneEmisor) {
      throw crearErrorFormato('El XML de factura no contiene emisor, líneas de detalle ni total válido.');
    }
    return;
  }

  if (senales < 2 || (!tieneTotal && !tieneLineas)) {
    throw crearErrorFormato(
      'Formato de factura no reconocido. Debe incluir datos verificables de factura (emisor, cédula, fecha, líneas o total).'
    );
  }
}

function analizarFactura({ texto_factura = '', nombre_archivo = null, tipo_mime = null, emisor = null } = {}) {
  const textoOriginal = String(texto_factura || '').trim();
  if (!textoOriginal) {
    throw crearErrorFormato('No se recibió contenido de factura para analizar.');
  }

  const textoSeguro = enmascararDatosSensibles(textoOriginal);
  const esXml = textoSeguro.startsWith('<') || /<\?xml|<Factura|<Tiquete|<NotaCredito|<NotaDebito|<Comprobante/i.test(textoSeguro.slice(0, 500));
  const extraido = esXml ? parsearXml(textoSeguro) : parsearTexto(textoSeguro);

  validarExtraccion(extraido, emisor, esXml);

  const emisorSeguro = emisor ? enmascararDatosSensibles(emisor) : extraido.emisor;
  const datos = {
    emisor: emisorSeguro,
    cedula: extraido.identificacion_emisor,
    identificacion_emisor: extraido.identificacion_emisor,
    fecha: extraido.fecha_emision,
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
    cedula: datos.cedula,
    identificacion: datos.identificacion_emisor,
    fecha: datos.fecha,
    numero_factura: datos.numero_factura,
    subtotal: datos.subtotal,
    impuestos: datos.impuestos,
    total: datos.total,
    lineas: datos.lineas,
    nota: 'Cuentas IBAN y correos electrónicos enmascarados antes del análisis; campos pendientes de confirmación por el colaborador.',
  });

  return { datos, fallback };
}

async function procesarFactura({
  id_empresa,
  id_usuario = null,
  texto_factura = '',
  archivo_base64 = null,
  nombre_archivo = null,
  tipo_mime = null,
  emisor = null,
  crear_borrador = true,
}) {
  const inicio = Date.now();
  const contenido = resolverContenidoDocumento({
    texto_factura,
    archivo_base64,
    nombre_archivo,
    tipo_mime,
  });
  const { datos, fallback } = analizarFactura({ texto_factura: contenido, nombre_archivo, tipo_mime, emisor });
  const factura_formateada = construirFacturaFormateada(datos);

  let respuesta;
  try {
    respuesta = await consultarModelo({
      sistema: `Eres ${AG01.nombre} (${AG01.codigo}) de MargenVivoCR. ${AG01.proposito} Redacta un resumen contable claro en español con los hallazgos clave de la factura (no devuelvas solo JSON crudo) y sin inventar datos.`,
      usuario: factura_formateada.resumen_legible,
    });
  } catch (err) {
    respuesta = {
      texto: `${factura_formateada.resumen_legible}\n\nNota: análisis generado localmente (${err.code || 'sin modelo externo'}).`,
      tokens: 0,
      proveedor: 'local:extractor-ag01',
      parcial: true,
    };
  }

  const estado_ejecucion = respuesta.parcial ? 'PARCIAL' : 'EXITOSA';

  let borrador = null;
  if (crear_borrador && BorradorFactura && typeof BorradorFactura.create === 'function') {
    try {
      const fechaValida = /^\d{4}-\d{2}-\d{2}/.test(String(datos.fecha || ''))
        ? String(datos.fecha).slice(0, 10)
        : null;
      borrador = await BorradorFactura.create({
        id_empresa,
        id_usuario,
        numero_factura: datos.numero_factura ? String(datos.numero_factura).slice(0, 60) : null,
        emisor: datos.emisor ? String(datos.emisor).slice(0, 180) : null,
        identificacion_emisor: datos.cedula ? String(datos.cedula).slice(0, 30) : null,
        fecha_emision: fechaValida,
        moneda: datos.moneda === 'USD' ? 'USD' : 'CRC',
        subtotal: datos.subtotal,
        impuestos: datos.impuestos,
        total: datos.total,
        lineas: datos.lineas,
        estado: 'PENDIENTE',
        origen_archivo: nombre_archivo ? String(nombre_archivo).slice(0, 255) : 'texto',
        diagnostico_ia: respuesta.texto,
        proveedor_modelo: respuesta.proveedor,
      });
    } catch {
      borrador = null;
    }
  }

  await registrarEjecucion({
    id_empresa,
    id_usuario,
    numero_agente: AG01.numero,
    nombre_agente: AG01.nombre,
    proveedor_modelo: respuesta.proveedor,
    resumen_entrada: { origen: nombre_archivo || 'texto', tipo_mime, campos_detectados: datos.campos_detectados },
    resumen_salida: { diagnostico: respuesta.texto, estado_ejecucion, total: datos.total, id_borrador: borrador?.id_borrador || null },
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
      id_borrador: borrador?.id_borrador || null,
    },
  });

  return {
    numero_agente: AG01.numero,
    codigo_agente: AG01.codigo,
    es_chatbot: AG01.es_chatbot,
    proveedor_modelo: respuesta.proveedor,
    diagnostico: respuesta.texto,
    datos,
    factura_formateada,
    borrador,
    tokens_consumidos: respuesta.tokens,
    latencia_ms: Date.now() - inicio,
    estado_ejecucion,
  };
}

module.exports = {
  AG01,
  analizarFactura,
  procesarFactura,
  extraerTextoDePdf,
  construirFacturaFormateada,
};
