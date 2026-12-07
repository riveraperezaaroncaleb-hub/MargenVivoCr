'use strict';

const { Empresa } = require('../models');
const { obtenerTipoCambioHoy } = require('../services/bccrService');
const { ejecutarDiagnostico } = require('../services/agents/ag07MargenesService');
const { sendReporteEjecutivoEmail } = require('../services/emailService');
const { registrarEjecucion } = require('../services/n8nExecutionService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.ejecutarResumen = async (req, res) => {
  const inicio = Date.now();
  let idEmpresa = null;

  try {
    const body = req.body || {};
    const idEmpresaValor = Number(body.id_empresa);

    if (!Number.isInteger(idEmpresaValor) || idEmpresaValor < 1) {
      return res.status(400).json({ error: 'id_empresa obligatorio y numérico' });
    }
    if (
      body.correo_administrador !== undefined &&
      body.correo_administrador !== null &&
      !EMAIL_REGEX.test(String(body.correo_administrador))
    ) {
      return res.status(400).json({ error: 'correo_administrador inválido' });
    }

    idEmpresa = idEmpresaValor;
    const empresa = await Empresa.findByPk(idEmpresaValor, { attributes: ['id_empresa', 'nombre_comercial'] });
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });

    const tipoCambio = await obtenerTipoCambioHoy(idEmpresaValor);
    const diagnostico = await ejecutarDiagnostico({ id_empresa: idEmpresaValor, id_usuario: null });

    const destinatario = body.correo_administrador || process.env.N8N_ADMIN_EMAIL;
    let notificacion = { proveedor: 'omitido' };
    if (destinatario) {
      try {
        notificacion = await sendReporteEjecutivoEmail({
          to: String(destinatario),
          fecha: tipoCambio?.fecha_referencia || new Date().toISOString().slice(0, 10),
          tipoCambio,
          diagnostico: diagnostico.diagnostico,
        });
      } catch {
        notificacion = { proveedor: 'fallido' };
      }
    }

    await registrarEjecucion({
      id_empresa: idEmpresaValor,
      workflow_codigo: 'WF-02',
      nombre_workflow: 'Resumen ejecutivo diario de márgenes',
      disparador: String(body.disparador || 'schedule-07:30').slice(0, 80),
      estado: 'EXITOSO',
      latencia_ms: Date.now() - inicio,
      resumen_resultado: {
        fecha: tipoCambio?.fecha_referencia,
        fuente_cambio: tipoCambio?.fuente,
        agente: diagnostico.codigo_agente,
        estado_agente: diagnostico.estado_ejecucion,
        notificacion: notificacion.proveedor,
      },
    });

    await logAccess({
      id_empresa: idEmpresaValor,
      tipo_evento: 'N8N_WF02_RESUMEN_EJECUTIVO',
      detalle_cambio: {
        workflow_codigo: 'WF-02',
        agente: diagnostico.codigo_agente,
        notificacion: notificacion.proveedor,
      },
    });

    return res.status(200).json({
      message: 'Resumen ejecutivo generado y enviado',
      tipo_cambio: {
        fecha: tipoCambio?.fecha_referencia,
        compra: tipoCambio?.tipo_cambio_compra,
        venta: tipoCambio?.tipo_cambio_venta,
        fuente: tipoCambio?.fuente,
      },
      diagnostico: {
        codigo_agente: diagnostico.codigo_agente,
        estado_ejecucion: diagnostico.estado_ejecucion,
        texto: diagnostico.diagnostico,
        datos: diagnostico.datos,
      },
      notificacion,
    });
  } catch (err) {
    try {
      await registrarEjecucion({
        id_empresa: idEmpresa,
        workflow_codigo: 'WF-02',
        nombre_workflow: 'Resumen ejecutivo diario de márgenes',
        disparador: 'schedule-07:30',
        estado: 'FALLIDO',
        latencia_ms: Date.now() - inicio,
        resumen_resultado: { error: 'No fue posible generar el resumen ejecutivo' },
      });
    } catch {
      return handleSequelizeError(res, err);
    }
    return handleSequelizeError(res, err);
  }
};
