'use strict';

const { SolicitudEliminacionDatos, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');
const { anonimizarUsuario, notificarConstanciaBaja } = require('../services/gobernanzaService');

const ATRIBUTOS_USUARIO = ['id_usuario', 'id_empresa', 'nombre_completo', 'correo', 'estado'];
const ESTADOS = ['PENDIENTE', 'EN_REVISION', 'COMPLETADA', 'RECHAZADA'];

function tieneRol(req, rol) {
  return Boolean(req.user && Array.isArray(req.user.roles) && req.user.roles.includes(rol));
}

/**
 * Política de acceso a una solicitud de eliminación de datos.
 * - Aislamiento multiempresa para TODOS los roles, incluido Administrador.
 * - Dentro de la empresa: Administrador y Auditor ven todas; el resto solo las propias.
 * Exportada para pruebas unitarias.
 */
function puedeAccederSolicitud(req, solicitud) {
  if (!req.user || !solicitud || !solicitud.usuario) return false;
  if (Number(solicitud.usuario.id_empresa) !== Number(req.user.id_empresa)) return false;
  if (tieneRol(req, 'Administrador') || tieneRol(req, 'Auditor')) return true;
  return Number(solicitud.id_usuario) === Number(req.user.id_usuario);
}

exports.puedeAccederSolicitud = puedeAccederSolicitud;

exports.getAll = async (req, res) => {
  try {
    // Siempre filtrado por la empresa del usuario autenticado, sin excepción por rol.
    const where = {};
    if (req.query.estado) where.estado = req.query.estado;

    const solicitudes = await SolicitudEliminacionDatos.findAll({
      where,
      include: [
        {
          model: Usuario,
          as: 'usuario',
          attributes: ATRIBUTOS_USUARIO,
          where: { id_empresa: req.user.id_empresa },
        },
      ],
      order: [['fecha_solicitud', 'DESC']],
    });

    return res.status(200).json(solicitudes);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const solicitud = await SolicitudEliminacionDatos.findByPk(req.params.id, {
      include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }],
    });

    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada' });

    if (!puedeAccederSolicitud(req, solicitud)) {
      // Mismo mensaje para "otra empresa" y "no es tuya" para no revelar existencia de datos ajenos.
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    return res.status(200).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
    if (motivo.length < 10) {
      return res.status(400).json({ error: 'Debe indicar un motivo de al menos 10 caracteres' });
    }

    const usuario = await Usuario.findByPk(req.user.id_usuario, { attributes: ATRIBUTOS_USUARIO });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const solicitud = await SolicitudEliminacionDatos.create({
      id_usuario: req.user.id_usuario,
      motivo,
      estado: 'PENDIENTE',
      datos_anonimizados: false,
    });

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'SOLICITUD_ELIMINACION_CREADA',
      req,
      detalle_cambio: { id_solicitud: solicitud.id_solicitud },
    });

    return res.status(201).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.resolve = async (req, res) => {
  try {
    const solicitud = await SolicitudEliminacionDatos.findByPk(req.params.id, {
      include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }],
    });

    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada' });

    // Un Administrador solo puede resolver solicitudes de su propia empresa.
    if (!solicitud.usuario || Number(solicitud.usuario.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    const { estado } = req.body;
    if (!ESTADOS.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Use: ${ESTADOS.join(', ')}` });
    }

    let notificacion = 'omitido';

    if (estado === 'COMPLETADA') {
      // Completar una baja SIEMPRE anonimiza de verdad; el flag del cuerpo ya no decide nada.
      if (solicitud.usuario.estado === 'ANONIMIZADO') {
        await solicitud.update({
          estado: 'COMPLETADA',
          datos_anonimizados: true,
          fecha_resolucion: new Date(),
        });
      } else {
        const { correo } = await anonimizarUsuario({
          id_usuario: solicitud.id_usuario,
          motivo: solicitud.motivo,
          ip_origen: req.ip || null,
          verificado_por: `ADMIN_${req.user.id_usuario}`,
          id_solicitud: solicitud.id_solicitud,
        });
        const resultado = await notificarConstanciaBaja({
          correo,
          id_solicitud: solicitud.id_solicitud,
        });
        notificacion = resultado.proveedor;
      }
    } else {
      // PENDIENTE, EN_REVISION o RECHAZADA: solo cambia el estado; nunca se anonimiza sin confirmación.
      await solicitud.update({
        estado,
        datos_anonimizados: false,
        fecha_resolucion: estado === 'RECHAZADA' ? new Date() : null,
      });
    }

    await solicitud.reload({ include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }] });

    await logAccess({
      id_empresa: solicitud.usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'SOLICITUD_ELIMINACION_RESUELTA',
      req,
      detalle_cambio: {
        id_solicitud: solicitud.id_solicitud,
        estado,
        datos_anonimizados: solicitud.datos_anonimizados,
        resuelto_por_usuario: req.user.id_usuario,
        notificacion,
      },
    });

    if (notificacion === 'fallido') {
      return res.status(503).json({
        error:
          'La solicitud se resolvió, pero no se pudo enviar la constancia de baja por correo. ' +
          'Reintente la notificación.',
        notificacion,
      });
    }

    return res.status(200).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
