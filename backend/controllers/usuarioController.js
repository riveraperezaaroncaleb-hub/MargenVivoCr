'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Usuario, Empresa, Rol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { getJwtSecret } = require('../middlewares/authMiddleware');
const { logAccess } = require('../utils/auditLogger');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derived);
}

function getCookieOptions() {
  const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 15 * 60 * 1000,
  };
}

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.user && !req.user.roles.includes('ADMIN')) {
      where.empresa_id = req.user.empresa_id;
    } else if (req.query.empresa_id) {
      where.empresa_id = req.query.empresa_id;
    }

    const usuarios = await Usuario.findAll({
      where,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id', 'nombre'] },
        { model: Rol, as: 'roles', attributes: ['id', 'nombre'], through: { attributes: [] } },
      ],
      order: [['id', 'ASC']],
    });
    return res.status(200).json(usuarios);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id, {
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id', 'nombre'] },
        { model: Rol, as: 'roles', attributes: ['id', 'nombre'], through: { attributes: [] } },
      ],
    });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (
      req.user &&
      !req.user.roles.includes('ADMIN') &&
      Number(usuario.empresa_id) !== Number(req.user.empresa_id)
    ) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    return res.status(200).json(usuario);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { empresa_id, nombre, email, password, activo } = req.body;
    const nuevo = await Usuario.create({
      empresa_id,
      nombre,
      email,
      password_hash: hashPassword(password),
      activo,
    });
    await logAccess({
      empresa_id: nuevo.empresa_id,
      usuario_id: req.user?.id || null,
      accion: 'USER_CREATED',
      recurso: req.originalUrl,
      resultado: 'EXITO',
      req,
      detalle: { target_usuario_id: nuevo.id },
    });
    const sinHash = await Usuario.findByPk(nuevo.id);
    return res.status(201).json(sinHash);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const usuario = await Usuario.scope('withPassword').findOne({
      where: { email },
      include: [{ model: Rol, as: 'roles', attributes: ['id', 'nombre'], through: { attributes: [] } }],
    });

    if (!usuario || !verifyPassword(password, usuario.password_hash)) {
      await logAccess({
        usuario_id: usuario ? usuario.id : null,
        empresa_id: usuario ? usuario.empresa_id : null,
        accion: 'LOGIN_FAILED',
        recurso: req.originalUrl,
        resultado: 'DENEGADO',
        req,
      });
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    if (!usuario.activo) {
      await logAccess({
        usuario_id: usuario.id,
        empresa_id: usuario.empresa_id,
        accion: 'LOGIN_INACTIVE',
        recurso: req.originalUrl,
        resultado: 'DENEGADO',
        req,
      });
      return res.status(403).json({ error: 'Usuario desactivado' });
    }

    await usuario.update({ ultimo_acceso: new Date() });

    const roles = (usuario.roles || []).map((r) => r.nombre);
    const token = jwt.sign(
      { sub: usuario.id, empresa_id: usuario.empresa_id, roles },
      getJwtSecret(),
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '15m',
        issuer: 'margenvivo-api',
        audience: 'margenvivo-client',
      }
    );

    res.cookie('access_token', token, getCookieOptions());

    await logAccess({
      empresa_id: usuario.empresa_id,
      usuario_id: usuario.id,
      accion: 'LOGIN_SUCCESS',
      recurso: req.originalUrl,
      resultado: 'EXITO',
      req,
    });

    const data = usuario.toJSON();
    delete data.password_hash;
    return res.status(200).json({ message: 'Autenticación exitosa', usuario: data });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.logout = async (req, res) => {
  res.clearCookie('access_token', { path: '/' });
  if (req.user) {
    await logAccess({
      empresa_id: req.user.empresa_id,
      usuario_id: req.user.id,
      accion: 'LOGOUT',
      recurso: req.originalUrl,
      resultado: 'EXITO',
      req,
    });
  }
  return res.status(200).json({ message: 'Sesión cerrada correctamente' });
};

exports.me = async (req, res) => {
  return res.status(200).json({ usuario: req.user });
};

exports.update = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (
      req.user &&
      !req.user.roles.includes('ADMIN') &&
      Number(usuario.id) !== Number(req.user.id)
    ) {
      return res.status(403).json({ error: 'No tiene permisos para modificar otro usuario' });
    }

    const { nombre, email, password, activo } = req.body;
    const payload = { nombre, email };
    if (req.user && req.user.roles.includes('ADMIN') && activo !== undefined) {
      payload.activo = activo;
    }
    if (password) payload.password_hash = hashPassword(password);

    await usuario.update(payload);
    const actualizado = await Usuario.findByPk(usuario.id);
    return res.status(200).json(actualizado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
    await usuario.destroy();
    return res.status(200).json({ message: 'Usuario eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
