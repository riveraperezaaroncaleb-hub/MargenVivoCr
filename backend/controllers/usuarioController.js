'use strict';

const bcrypt = require('bcrypt');
const sequelize = require('../config/database');
const { Usuario, Empresa, Rol, UsuarioRol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const SALT_ROUNDS = 10;
const ATRIBUTOS_USUARIO = [
  'id_usuario',
  'id_empresa',
  'nombre_completo',
  'correo',
  'identificacion',
  'estado',
  'ultimo_acceso',
  'creado_en',
  'departamento_area',
];

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

function esAuditor(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Auditor'));
}

function esPropio(req, idUsuario) {
  return Number(req.user.id_usuario) === Number(idUsuario);
}

exports.getAll = async (req, res) => {
  try {
    // La empresa sale del token, nunca de la query (anti-IDOR), tambien para Administrador.
    const where = { id_empresa: req.user.id_empresa };

    const usuarios = await Usuario.findAll({
      where,
      attributes: ATRIBUTOS_USUARIO,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial', 'moneda_base'] },
        { model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol'], through: { attributes: [] } },
      ],
      order: [['id_usuario', 'ASC']],
    });

    return res.status(200).json(usuarios);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id, {
      attributes: ATRIBUTOS_USUARIO,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial', 'moneda_base'] },
        { model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol'], through: { attributes: [] } },
      ],
    });

    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    // Anti-IDOR: un usuario de otra empresa no existe para este token (404 para todos los roles).
    if (Number(usuario.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    if (!esAdmin(req) && !esAuditor(req) && !esPropio(req, usuario.id_usuario)) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    return res.status(200).json(usuario);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  const t = await sequelize.transaction();

  try {
    const {
      nombre_completo,
      correo,
      identificacion,
      password,
      estado,
      departamento_area,
      id_rol,
      nombre_rol,
    } = req.body;

    // La empresa del nuevo usuario siempre es la del token (anti-IDOR); no se acepta id_empresa del body.
    const empresaDestino = Number(req.user.id_empresa);

    const empresa = await Empresa.findByPk(empresaDestino, { transaction: t });
    if (!empresa || empresa.estado !== 'ACTIVA') {
      await t.rollback();
      return res.status(404).json({ error: 'Empresa no encontrada o inactiva' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    const usuario = await Usuario.create(
      {
        id_empresa: empresaDestino,
        nombre_completo,
        correo,
        password_hash,
        identificacion,
        estado: estado || 'ACTIVO',
        departamento_area: departamento_area || null,
      },
      { transaction: t }
    );

    let rolAsignado = null;
    if (id_rol) {
      const rol = await Rol.findByPk(id_rol, { transaction: t });
      if (!rol) {
        await t.rollback();
        return res.status(404).json({ error: 'Rol no encontrado' });
      }
      rolAsignado = rol;
    } else if (nombre_rol) {
      const rol = await Rol.findOne({ where: { nombre_rol }, transaction: t });
      if (!rol) {
        await t.rollback();
        return res.status(404).json({ error: 'Rol no encontrado' });
      }
      rolAsignado = rol;
    } else {
      rolAsignado = await Rol.findOne({ where: { nombre_rol: 'Cliente' }, transaction: t });
    }

    if (rolAsignado) {
      await UsuarioRol.create(
        {
          id_usuario: usuario.id_usuario,
          id_rol: rolAsignado.id_rol,
          asignado_por_usuario: req.user.id_usuario,
          asignado_en: new Date(),
        },
        { transaction: t }
      );
    }

    await t.commit();

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'USUARIO_CREADO',
      req,
      detalle_cambio: {
        id_usuario_creado: usuario.id_usuario,
        rol: rolAsignado ? rolAsignado.nombre_rol : null,
      },
    });

    return res.status(201).json({
      id_usuario: usuario.id_usuario,
      id_empresa: usuario.id_empresa,
      nombre_completo: usuario.nombre_completo,
      correo: usuario.correo,
      identificacion: usuario.identificacion,
      estado: usuario.estado,
      departamento_area: usuario.departamento_area,
      rol: rolAsignado ? rolAsignado.nombre_rol : null,
    });
  } catch (err) {
    if (!t.finished) {
      try {
        await t.rollback();
      } catch (_) {}
    }
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario || Number(usuario.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (!esAdmin(req) && !esPropio(req, usuario.id_usuario)) {
      return res.status(403).json({ error: 'No tiene permisos para modificar otro usuario' });
    }

    const payload = {};
    // id_empresa del body se ignora: un usuario no puede moverse a otra empresa (anti-IDOR).
    const { nombre_completo, correo, identificacion, departamento_area, password, estado } = req.body;

    if (nombre_completo !== undefined) payload.nombre_completo = nombre_completo;
    if (correo !== undefined) payload.correo = correo;
    if (identificacion !== undefined) payload.identificacion = identificacion;
    if (departamento_area !== undefined) payload.departamento_area = departamento_area;
    if (password) payload.password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    if (esAdmin(req) && estado !== undefined) {
      payload.estado = estado;
    }

    await usuario.update(payload);

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'USUARIO_ACTUALIZADO',
      req,
      detalle_cambio: { id_usuario_actualizado: usuario.id_usuario },
    });

    const actualizado = await Usuario.findByPk(usuario.id_usuario, { attributes: ATRIBUTOS_USUARIO });
    return res.status(200).json(actualizado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario || Number(usuario.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (Number(usuario.id_usuario) === Number(req.user.id_usuario)) {
      return res.status(400).json({ error: 'No puede desactivar su propia cuenta' });
    }

    await usuario.update({ estado: 'INACTIVO' });

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'USUARIO_DESACTIVADO',
      req,
      detalle_cambio: { id_usuario_afectado: usuario.id_usuario },
    });

    return res.status(200).json({ message: 'Usuario desactivado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
