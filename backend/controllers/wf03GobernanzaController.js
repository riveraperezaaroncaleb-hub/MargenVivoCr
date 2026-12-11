'use strict';

const { Usuario } = require('../models');
const { registrarConsentimiento, anonimizarUsuario } = require('../services/gobernanzaService');
const { sendConstanciaGobernanzaEmail } = require('../services/emailService');
const { registrarEjecucion } = require('../services/n8nExecutionService');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarCorreo(valor) {
  return EMAIL_REGEX.test(String(valor || ''));
}

exports.registrarOnboarding = async (req, res) => {
  const inicio = Date.now();
  let idEmpresa = null;

  try {
    const body = req.body || {};
    const idUsuario = Number(body.id_usuario);

    if (!Number.isInteger(idUsuario) || idUsuario < 1) {
      return res.status(400).json({ error: 'id_usuario obligatorio y numérico' });
    }
    if (body.acepto_terminos !== true || body.acepto_privacidad !== true) {
      return res.status(400).json({ error: 'Debe aceptar términos y política de privacidad' });
    }
    if (body.id_empresa !== undefined && (!Number.isInteger(Number(body.id_empresa)) || Number(body.id_empresa) < 1)) {
      return res.status(400).json({ error: 'id_empresa inválido' });
    }

    const usuario = await Usuario.findByPk(idUsuario, {
      attributes: ['id_usuario', 'id_empresa', 'correo', 'estado'],
    });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (usuario.estado === 'ANONIMIZADO') {
      return res.status(409).json({ error: 'No es posible registrar consentimiento de un usuario anonimizado' });
    }
    if (body.id_empresa !== undefined && Number(body.id_empresa) !== usuario.id_empresa) {
      return res.status(403).json({ error: 'El usuario no pertenece a la empresa indicada' });
    }

    idEmpresa = usuario.id_empresa;
    const fechaAceptacion = body.fecha_aceptacion ? new Date(body.fecha_aceptacion) : new Date();
    if (Number.isNaN(fechaAceptacion.getTime())) {
      return res.status(400).json({ error: 'fecha_aceptacion inválida' });
    }

    const { registro, reutilizado, hash_probatorio_sha256 } = await registrarConsentimiento({
      id_usuario: idUsuario,
      version_terminos: body.version_terminos || 'v1.0',
      version_privacidad: body.version_privacidad || 'v1.0-Ley8968',
      acepto_terminos: true,
      acepto_privacidad: true,
      ip_registro: body.ip_registro || null,
      fecha_aceptacion: fechaAceptacion,
    });

    let notificacion = { proveedor: 'omitido' };
    if (validarCorreo(usuario.correo)) {
      try {
        notificacion = await sendConstanciaGobernanzaEmail({
          to: usuario.correo,
          tipo: 'ONBOARDING',
          idReferencia: registro.id_consentimiento,
          fecha: fechaAceptacion.toISOString().slice(0, 10),
        });
      } catch {
        notificacion = { proveedor: 'fallido' };
      }
    }

    await registrarEjecucion({
      id_empresa: idEmpresa,
      workflow_codigo: 'WF-03',
      nombre_workflow: 'Gobernanza de datos Ley N.º 8968',
      disparador: String(body.disparador || 'onboarding').slice(0, 80),
      estado: 'EXITOSO',
      latencia_ms: Date.now() - inicio,
      resumen_resultado: {
        evento: 'ONBOARDING',
        id_consentimiento: registro.id_consentimiento,
        reutilizado,
        notificacion: notificacion.proveedor,
      },
    });

    await logAccess({
      id_empresa: idEmpresa,
      id_usuario: idUsuario,
      tipo_evento: 'N8N_WF03_CONSENTIMIENTO_REGISTRADO',
      detalle_cambio: {
        id_consentimiento: registro.id_consentimiento,
        hash_probatorio_sha256,
        notificacion: notificacion.proveedor,
      },
    });

    if (notificacion.proveedor === 'fallido') {
      return res.status(503).json({
        error:
          'El consentimiento se registró, pero no se pudo enviar la constancia por correo. ' +
          'Reintente la notificación.',
        notificacion: notificacion.proveedor,
      });
    }

    return res.status(reutilizado ? 200 : 201).json({
      message: reutilizado ? 'Consentimiento ya registrado con idéntica evidencia' : 'Consentimiento registrado y constancia enviada',
      consentimiento: {
        id_consentimiento: registro.id_consentimiento,
        version_terminos: registro.version_terminos,
        version_privacidad: registro.version_privacidad,
        hash_probatorio_sha256: registro.hash_probatorio_sha256,
        fecha_aceptacion: registro.fecha_aceptacion,
      },
      notificacion,
    });
  } catch (err) {
    try {
      await registrarEjecucion({
        id_empresa: idEmpresa,
        workflow_codigo: 'WF-03',
        nombre_workflow: 'Gobernanza de datos Ley N.º 8968',
        disparador: 'onboarding',
        estado: 'FALLIDO',
        latencia_ms: Date.now() - inicio,
        resumen_resultado: { evento: 'ONBOARDING', error: 'No fue posible registrar el consentimiento' },
      });
    } catch {
      return handleSequelizeError(res, err);
    }
    return handleSequelizeError(res, err);
  }
};

exports.anonimizarTitular = async (req, res) => {
  const inicio = Date.now();
  let idEmpresa = null;

  try {
    const body = req.body || {};
    const idUsuario = Number(body.id_usuario);

    if (!Number.isInteger(idUsuario) || idUsuario < 1) {
      return res.status(400).json({ error: 'id_usuario obligatorio y numérico' });
    }
    if (!validarCorreo(body.correo)) {
      return res.status(400).json({ error: 'correo del titular obligatorio y válido' });
    }
    if (body.confirmacion !== 'ANONIMIZAR') {
      return res.status(400).json({ error: 'confirmación obligatoria: ANONIMIZAR' });
    }
    if (typeof body.motivo !== 'string' || body.motivo.trim().length < 5) {
      return res.status(400).json({ error: 'motivo obligatorio (mínimo 5 caracteres)' });
    }

    const usuario = await Usuario.findByPk(idUsuario, {
      attributes: ['id_usuario', 'id_empresa', 'correo', 'estado'],
    });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (usuario.estado === 'ANONIMIZADO') {
      return res.status(409).json({ error: 'El usuario ya fue anonimizado' });
    }
    if (String(usuario.correo).toLowerCase() !== String(body.correo).trim().toLowerCase()) {
      return res.status(403).json({ error: 'El correo de verificación no coincide con el titular' });
    }

    idEmpresa = usuario.id_empresa;
    const { solicitud, correo } = await anonimizarUsuario({
      id_usuario: idUsuario,
      motivo: body.motivo.trim().slice(0, 255),
      ip_origen: body.ip_registro || req.ip || null,
      verificado_por: 'WEBHOOK_N8N_CORREO_VERIFICADO',
    });

    let notificacion = { proveedor: 'omitido' };
    if (validarCorreo(correo)) {
      try {
        notificacion = await sendConstanciaGobernanzaEmail({
          to: correo,
          tipo: 'BAJA',
          idReferencia: solicitud.id_solicitud,
          fecha: new Date().toISOString().slice(0, 10),
        });
      } catch {
        notificacion = { proveedor: 'fallido' };
      }
    }

    await registrarEjecucion({
      id_empresa: idEmpresa,
      workflow_codigo: 'WF-03',
      nombre_workflow: 'Gobernanza de datos Ley N.º 8968',
      disparador: String(body.disparador || 'baja').slice(0, 80),
      estado: 'EXITOSO',
      latencia_ms: Date.now() - inicio,
      resumen_resultado: {
        evento: 'BAJA',
        id_solicitud: solicitud.id_solicitud,
        notificacion: notificacion.proveedor,
      },
    });

    await logAccess({
      id_empresa: idEmpresa,
      id_usuario: idUsuario,
      tipo_evento: 'N8N_WF03_ANONIMIZACION_VERIFICADA',
      detalle_cambio: {
        id_solicitud: solicitud.id_solicitud,
        estado: solicitud.estado,
        verificado_por: 'WEBHOOK_N8N_CORREO_VERIFICADO',
      },
    });

    if (notificacion.proveedor === 'fallido') {
      return res.status(503).json({
        error:
          'La baja se completó, pero no se pudo enviar la constancia por correo. ' +
          'Reintente la notificación.',
        notificacion: notificacion.proveedor,
      });
    }

    return res.status(200).json({
      message: 'Datos anonimizados y constancia enviada conforme a la Ley N.º 8968',
      solicitud: {
        id_solicitud: solicitud.id_solicitud,
        estado: solicitud.estado,
        datos_anonimizados: solicitud.datos_anonimizados,
        retencion_legal_contable: solicitud.retencion_legal_contable,
        fecha_resolucion: solicitud.fecha_resolucion,
      },
      notificacion,
    });
  } catch (err) {
    try {
      await registrarEjecucion({
        id_empresa: idEmpresa,
        workflow_codigo: 'WF-03',
        nombre_workflow: 'Gobernanza de datos Ley N.º 8968',
        disparador: 'baja',
        estado: 'FALLIDO',
        latencia_ms: Date.now() - inicio,
        resumen_resultado: { evento: 'BAJA', error: 'No fue posible anonimizar al titular' },
      });
    } catch {
      return handleSequelizeError(res, err);
    }
    return handleSequelizeError(res, err);
  }
};
