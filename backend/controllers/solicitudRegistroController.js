'use strict';

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const sequelize = require('../config/database');
const {
  SolicitudRegistroCuenta,
  Empresa,
  Usuario,
  Rol,
  UsuarioRol,
  ConsentimientoLegal,
  BitacoraAuditoriaAcceso,
} = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { indiceCiego } = require('../utils/fieldCrypto');

const SALT_ROUNDS = 10;

exports.crearSolicitud = async (req, res) => {
  try {
    const {
      id_empresa = 1,
      nombre_completo,
      correo,
      identificacion,
      departamento_area = null,
      rol_solicitado = 'Cliente',
      password,
      acepto_terminos,
      acepto_privacidad,
    } = req.body;

    if (acepto_terminos !== true || acepto_privacidad !== true) {
      return res.status(400).json({
        error: 'Debe aceptar los términos de uso y la política de privacidad (Ley N.º 8968)',
      });
    }

    const empresa = await Empresa.findByPk(id_empresa);
    if (!empresa || empresa.estado !== 'ACTIVA') {
      return res.status(404).json({ error: 'Empresa no encontrada o inactiva' });
    }

    const correoHash = indiceCiego(correo, 'email');
    const usuarioExistente = await Usuario.findOne({ where: { correo_hash: correoHash } });
    if (usuarioExistente) {
      return res.status(400).json({ error: 'Ya existe una cuenta registrada con este correo' });
    }

    const solicitudPendiente = await SolicitudRegistroCuenta.findOne({
      where: { correo_hash: correoHash, estado: 'PENDIENTE' },
    });
    if (solicitudPendiente) {
      return res.status(400).json({ error: 'Ya existe una solicitud pendiente para este correo' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const nueva = await SolicitudRegistroCuenta.create({
      id_empresa,
      nombre_completo,
      correo,
      identificacion,
      departamento_area,
      rol_solicitado,
      password_hash,
      acepto_terminos: true,
      acepto_privacidad: true,
      ip_registro: req.ip || '0.0.0.0',
      estado: 'PENDIENTE',
      creado_en: new Date(),
    });

    return res.status(201).json({
      message: 'Solicitud enviada. Un Administrador revisará y aprobará tu cuenta.',
      solicitud: {
        id_solicitud: nueva.id_solicitud,
        correo: nueva.correo,
        estado: nueva.estado,
      },
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.estado) where.estado = req.query.estado;
    const solicitudes = await SolicitudRegistroCuenta.findAll({
      where,
      order: [['creado_en', 'DESC']],
    });
    return res.status(200).json(solicitudes);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.aprobar = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const solicitud = await SolicitudRegistroCuenta.scope('withPassword').findOne({
      where: { id_solicitud: req.params.id, id_empresa: req.user.id_empresa },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!solicitud) {
      await t.rollback();
      return res.status(404).json({ error: 'Solicitud no encontrada' });
    }
    if (solicitud.estado !== 'PENDIENTE') {
      await t.rollback();
      return res.status(400).json({ error: `La solicitud ya fue ${solicitud.estado}` });
    }

    const rolFinalNombre = req.body?.nombre_rol || solicitud.rol_solicitado || 'Cliente';
    const rol = await Rol.findOne({ where: { nombre_rol: rolFinalNombre }, transaction: t });
    if (!rol) {
      await t.rollback();
      return res.status(400).json({ error: 'Rol asignado inválido' });
    }

    const ahora = new Date();
    const usuario = await Usuario.create(
      {
        id_empresa: solicitud.id_empresa,
        nombre_completo: solicitud.nombre_completo,
        correo: solicitud.correo,
        password_hash: solicitud.password_hash,
        identificacion: solicitud.identificacion,
        departamento_area: solicitud.departamento_area,
        estado: 'ACTIVO',
        creado_en: ahora,
      },
      { transaction: t }
    );

    await UsuarioRol.create(
      {
        id_usuario: usuario.id_usuario,
        id_rol: rol.id_rol,
        asignado_por_usuario: req.user.id_usuario,
        asignado_en: ahora,
      },
      { transaction: t }
    );

    const payloadHash = `${usuario.id_usuario}|${solicitud.correo}|v1.0|v1.0-Ley8968|${ahora.toISOString()}|${solicitud.ip_registro || '0.0.0.0'}`;
    await ConsentimientoLegal.create(
      {
        id_usuario: usuario.id_usuario,
        version_terminos: 'v1.0',
        version_privacidad: 'v1.0-Ley8968',
        acepto_terminos: true,
        acepto_privacidad: true,
        hash_probatorio_sha256: crypto.createHash('sha256').update(payloadHash).digest('hex'),
        ip_registro: solicitud.ip_registro,
        fecha_aceptacion: ahora,
      },
      { transaction: t }
    );

    await solicitud.update(
      { estado: 'APROBADA', revisado_por: req.user.id_usuario, resuelto_en: ahora },
      { transaction: t }
    );

    await BitacoraAuditoriaAcceso.create(
      {
        id_empresa: req.user.id_empresa,
        id_usuario: req.user.id_usuario,
        tipo_evento: 'APROBACION_SOLICITUD_CUENTA',
        ip_origen: req.ip || null,
        detalle_cambio: {
          id_solicitud: solicitud.id_solicitud,
          id_usuario_creado: usuario.id_usuario,
          rol: rol.nombre_rol,
        },
        ocurrido_en: ahora,
      },
      { transaction: t }
    );

    await t.commit();
    return res.status(200).json({
      message: 'Cuenta aprobada y creada correctamente',
      id_usuario: usuario.id_usuario,
      rol: rol.nombre_rol,
    });
  } catch (err) {
    await t.rollback();
    return handleSequelizeError(res, err);
  }
};

exports.rechazar = async (req, res) => {
  try {
    const solicitud = await SolicitudRegistroCuenta.findOne({
      where: { id_solicitud: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada' });
    if (solicitud.estado !== 'PENDIENTE') {
      return res.status(400).json({ error: `La solicitud ya fue ${solicitud.estado}` });
    }

    const ahora = new Date();
    await solicitud.update({
      estado: 'RECHAZADA',
      revisado_por: req.user.id_usuario,
      motivo_rechazo: req.body?.motivo_rechazo || 'Solicitud rechazada por el Administrador',
      resuelto_en: ahora,
    });

    await BitacoraAuditoriaAcceso.create({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'RECHAZO_SOLICITUD_CUENTA',
      ip_origen: req.ip || null,
      detalle_cambio: { id_solicitud: solicitud.id_solicitud },
      ocurrido_en: ahora,
    });

    return res.status(200).json({ message: 'Solicitud rechazada', solicitud });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
