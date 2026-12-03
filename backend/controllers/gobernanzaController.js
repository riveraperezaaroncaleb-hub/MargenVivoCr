'use strict';

const bcrypt = require('bcrypt');
const { Usuario, SolicitudEliminacionDatos } = require('../models');
const {
  anonimizarUsuario,
  notificarConstanciaBaja,
  DATOS_CONSERVADOS,
} = require('../services/gobernanzaService');
const { handleSequelizeError } = require('../utils/handleError');

exports.solicitudBaja = async (req, res) => {
  try {
    const { password, motivo } = req.body;
    const idUsuario = req.user.id_usuario;

    const usuario = await Usuario.scope('withPassword').findByPk(idUsuario);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) return res.status(401).json({ error: 'Contraseña actual incorrecta' });

    const { solicitud, correo, perfiles_faciales_eliminados } = await anonimizarUsuario({
      id_usuario: idUsuario,
      motivo,
      ip_origen: req.ip || null,
      verificado_por: 'PASSWORD',
    });

    // La constancia se envía al correo original, después de confirmar la anonimización.
    const notificacion = await notificarConstanciaBaja({
      correo,
      id_solicitud: solicitud.id_solicitud,
    });

    res.clearCookie('access_token', { path: '/' });

    return res.status(200).json({
      message: 'Datos personales anonimizados conforme a la Ley N.º 8968',
      solicitud: {
        id_solicitud: solicitud.id_solicitud,
        estado: solicitud.estado,
        datos_anonimizados: solicitud.datos_anonimizados,
        retencion_legal_contable: solicitud.retencion_legal_contable,
        fecha_resolucion: solicitud.fecha_resolucion,
      },
      perfiles_faciales_eliminados,
      datos_conservados: DATOS_CONSERVADOS,
      notificacion: notificacion.proveedor,
    });
  } catch (err) {
    if (err.code === 'YA_ANONIMIZADO') {
      return res.status(409).json({ error: err.message });
    }
    return handleSequelizeError(res, err);
  }
};

exports.listarSolicitudes = async (req, res) => {
  try {
    const solicitudes = await SolicitudEliminacionDatos.findAll({
      attributes: [
        'id_solicitud',
        'id_usuario',
        'estado',
        'datos_anonimizados',
        'fecha_solicitud',
        'fecha_resolucion',
        'retencion_legal_contable',
      ],
      include: [
        {
          model: Usuario,
          as: 'usuario',
          where: { id_empresa: req.user.id_empresa },
          attributes: ['id_usuario', 'estado'],
        },
      ],
      order: [['fecha_solicitud', 'DESC']],
    });
    return res.status(200).json(solicitudes);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
