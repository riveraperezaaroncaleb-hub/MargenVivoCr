'use strict';

const { SolicitudEliminacionDatos, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const ATRIBUTOS_USUARIO = ['id_usuario', 'id_empresa', 'nombre_completo', 'correo', 'estado'];
const ESTADOS = ['PENDIENTE', 'EN_REVISION', 'COMPLETADA', 'RECHAZADA'];

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

function esAuditor(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Auditor'));
}

exports.getAll = async (req, res) => {
  try {
    const include = esAdmin(req)
      ? [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }]
      : [
          {
            model: Usuario,
            as: 'usuario',
            attributes: ATRIBUTOS_USUARIO,
            where: { id_empresa: req.user.id_empresa },
          },
        ];

    const where = {};
    if (req.query.estado) where.estado = req.query.estado;

    const solicitudes = await SolicitudEliminacionDatos.findAll({
      where,
      include,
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

    const propia = Number(solicitud.id_usuario) === Number(req.user.id_usuario);
    const mismaEmpresa = solicitud.usuario && Number(solicitud.usuario.id_empresa) === Number(req.user.id_empresa);

    if (!esAdmin(req) && !mismaEmpresa) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }
    if (!esAdmin(req) && !esAuditor(req) && !propia) {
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

    const { estado, datos_anonimizados } = req.body;
    if (!ESTADOS.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Use: ${ESTADOS.join(', ')}` });
    }

    const payload = {
      estado,
      datos_anonimizados: datos_anonimizados === true,
      fecha_resolucion: estado === 'COMPLETADA' || estado === 'RECHAZADA' ? new Date() : null,
    };

    await solicitud.update(payload);

    await logAccess({
      id_empresa: solicitud.usuario ? solicitud.usuario.id_empresa : null,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'SOLICITUD_ELIMINACION_RESUELTA',
      req,
      detalle_cambio: {
        id_solicitud: solicitud.id_solicitud,
        estado,
        resuelto_por_usuario: req.user.id_usuario,
      },
    });

    return res.status(200).json(solicitud);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
