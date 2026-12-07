'use strict';

const { BorradorFactura, Empresa, EjecucionN8n } = require('../models');
const { procesarFactura } = require('../services/agents/ag01FacturaService');
const { sendFacturaBorradorEmail } = require('../services/emailService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

function validarPayload(body) {
  if (!body || typeof body !== 'object') return 'Cuerpo de solicitud inválido';
  if (!Number.isInteger(Number(body.id_empresa)) || Number(body.id_empresa) < 1) {
    return 'id_empresa obligatorio y numérico';
  }
  if (typeof body.texto_factura !== 'string' || body.texto_factura.trim().length < 10) {
    return 'texto_factura obligatorio (mínimo 10 caracteres)';
  }
  if (body.correo_colaborador !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.correo_colaborador))) {
    return 'correo_colaborador inválido';
  }
  return null;
}

exports.ingestarFactura = async (req, res) => {
  const inicio = Date.now();
  let estado = 'EXITOSO';

  try {
    const errorValidacion = validarPayload(req.body);
    if (errorValidacion) {
      return res.status(400).json({ error: errorValidacion });
    }

    const {
      id_empresa,
      texto_factura,
      nombre_archivo = null,
      tipo_mime = null,
      emisor = null,
      correo_colaborador = null,
      disparador = 'webhook',
    } = req.body;

    const empresa = await Empresa.findByPk(Number(id_empresa), { attributes: ['id_empresa'] });
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });

    const analisis = await procesarFactura({
      id_empresa: Number(id_empresa),
      id_usuario: null,
      texto_factura,
      nombre_archivo,
      tipo_mime,
      emisor,
    });

    const fechaDetectada = analisis.datos.fecha_emision;
    const borrador = await BorradorFactura.create({
      id_empresa: Number(id_empresa),
      id_usuario: null,
      numero_factura: analisis.datos.numero_factura
        ? String(analisis.datos.numero_factura).slice(0, 60)
        : `AUTO-${Date.now()}`,
      emisor: analisis.datos.emisor ? String(analisis.datos.emisor).slice(0, 180) : null,
      identificacion_emisor: analisis.datos.identificacion_emisor
        ? String(analisis.datos.identificacion_emisor).slice(0, 30)
        : null,
      fecha_emision: /^\d{4}-\d{2}-\d{2}$/.test(fechaDetectada || '') ? fechaDetectada : null,
      moneda: analisis.datos.moneda,
      subtotal: analisis.datos.subtotal,
      impuestos: analisis.datos.impuestos,
      total: analisis.datos.total,
      lineas: analisis.datos.lineas,
      estado: 'PENDIENTE',
      origen_archivo: nombre_archivo ? String(nombre_archivo).slice(0, 255) : null,
      diagnostico_ia: analisis.diagnostico,
      proveedor_modelo: analisis.proveedor_modelo,
    });

    const destinatario = correo_colaborador || process.env.N8N_COLABORADOR_EMAIL;
    let notificacion = { proveedor: 'omitido' };
    if (destinatario) {
      try {
        notificacion = await sendFacturaBorradorEmail({
          to: String(destinatario),
          numeroFactura: borrador.numero_factura,
          emisor: borrador.emisor,
          total: borrador.total,
          idBorrador: borrador.id_borrador,
        });
      } catch {
        notificacion = { proveedor: 'fallido' };
      }
    }

    const resumenResultado = {
      id_borrador: borrador.id_borrador,
      estado_borrador: borrador.estado,
      numero_factura: borrador.numero_factura,
      total: borrador.total,
      notificacion: notificacion.proveedor,
    };

    await EjecucionN8n.create({
      id_empresa: Number(id_empresa),
      workflow_codigo: 'WF-01',
      nombre_workflow: 'Ingesta automática de facturas',
      disparador: String(disparador).slice(0, 60),
      estado,
      latencia_ms: Date.now() - inicio,
      resumen_resultado: resumenResultado,
      ejecutada_en: new Date(),
    });

    await logAccess({
      id_empresa: Number(id_empresa),
      tipo_evento: 'N8N_WF01_FACTURA_INGESTADA',
      detalle_cambio: {
        id_borrador: borrador.id_borrador,
        workflow_codigo: 'WF-01',
        notificacion: notificacion.proveedor,
      },
    });

    return res.status(201).json({
      message: 'Borrador de factura creado y notificación enviada',
      borrador: {
        id_borrador: borrador.id_borrador,
        numero_factura: borrador.numero_factura,
        estado: borrador.estado,
        emisor: borrador.emisor,
        total: borrador.total,
      },
      analisis: {
        codigo_agente: analisis.codigo_agente,
        estado_ejecucion: analisis.estado_ejecucion,
        proveedor_modelo: analisis.proveedor_modelo,
        diagnostico: analisis.diagnostico,
        datos: analisis.datos,
      },
      notificacion,
    });
  } catch (err) {
    estado = 'FALLIDO';
    try {
      await EjecucionN8n.create({
        id_empresa: Number(req.body?.id_empresa) || null,
        workflow_codigo: 'WF-01',
        nombre_workflow: 'Ingesta automática de facturas',
        disparador: 'webhook',
        estado,
        latencia_ms: Date.now() - inicio,
        resumen_resultado: { error: 'No fue posible completar la ingesta' },
        ejecutada_en: new Date(),
      });
    } catch {
      return handleSequelizeError(res, err);
    }
    return handleSequelizeError(res, err);
  }
};
