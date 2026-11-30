'use strict';

const bcrypt = require('bcrypt');
const sequelize = require('../config/database');
const { Usuario, SolicitudEliminacionDatos, BitacoraAuditoriaAcceso } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.solicitudBaja = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { password, motivo } = req.body;
    const idUsuario = req.user.id_usuario;

    const usuario = await Usuario.scope('withPassword').findByPk(idUsuario, { transaction: t });
    if (!usuario) {
      await t.rollback();
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) {
      await t.rollback();
      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const ahora = new Date();
    const marcaTiempo = Date.now();
    const correoAnonimo = `anon_${idUsuario}_${marcaTiempo}@anonimizado.local`;

    await usuario.update(
      {
        nombre_completo: `Usuario Anonimizado #${idUsuario}`,
        correo: correoAnonimo,
        identificacion: `ANON-${idUsuario}`,
        estado: 'ANONIMIZADO',
      },
      { transaction: t }
    );

    const solicitud = await SolicitudEliminacionDatos.create(
      {
        id_usuario: idUsuario,
        motivo,
        estado: 'COMPLETADA',
        datos_anonimizados: true,
        retencion_legal_contable:
          'Retención fiscal y contable obligatoria por 5 años según normativa tributaria (DGT Costa Rica) y Ley N.º 8968',
        fecha_solicitud: ahora,
        fecha_resolucion: ahora,
      },
      { transaction: t }
    );

    await BitacoraAuditoriaAcceso.create(
      {
        id_empresa: usuario.id_empresa,
        id_usuario: idUsuario,
        tipo_evento: 'LEY_8968_SOLICITUD_BAJA_ANONIMIZACION',
        ip_origen: req.ip || null,
        detalle_cambio: {
          id_solicitud: solicitud.id_solicitud,
          estado_usuario: 'ANONIMIZADO',
          retencion_anos: 5,
        },
        ocurrido_en: ahora,
      },
      { transaction: t }
    );

    await t.commit();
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
    });
  } catch (err) {
    await t.rollback();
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
