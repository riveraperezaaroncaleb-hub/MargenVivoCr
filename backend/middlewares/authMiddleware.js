'use strict';

const jwt = require('jsonwebtoken');
const { Usuario, Rol } = require('../models');
const { logAccess } = require('../utils/auditLogger');
const { authorizeRoles } = require('./roleMiddleware');

const JERARQUIA_ROLES = {
  Cliente: 10,
  Auditor: 40,
  Colaborador: 50,
  Administrador: 100,
};

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET debe estar definido y tener al menos 32 caracteres');
  }
  return secret;
}

async function authenticateJWT(req, res, next) {
  try {
    const authHeader = req.get('Authorization');
    const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken = req.cookies && req.cookies.access_token;
    const token = bearerToken || cookieToken;

    if (!token) {
      await logAccess({
        tipo_evento: 'AUTH_TOKEN_AUSENTE',
        req,
        detalle_cambio: { ruta: req.originalUrl },
      });
      return res.status(401).json({ error: 'Token de autenticación requerido' });
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      issuer: 'margenvivo-api',
      audience: 'margenvivo-client',
    });

    const usuario = await Usuario.findByPk(decoded.id_usuario, {
      include: [{ model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol'], through: { attributes: [] } }],
    });

    if (!usuario || usuario.estado !== 'ACTIVO') {
      await logAccess({
        id_usuario: decoded.id_usuario || null,
        id_empresa: decoded.id_empresa || null,
        tipo_evento: 'AUTH_USUARIO_INACTIVO',
        req,
        detalle_cambio: { ruta: req.originalUrl },
      });
      return res.status(401).json({ error: 'Sesión inválida o usuario inactivo' });
    }

    if (decoded.id_empresa !== usuario.id_empresa) {
      return res.status(401).json({ error: 'Sesión inválida' });
    }

    // Revocación: un token emitido antes del último logout trae una versión menor a la vigente.
    // Los tokens sin claim `tv` (emitidos antes de la migración) equivalen a la versión 0.
    if ((decoded.tv ?? 0) !== (usuario.token_version ?? 0)) {
      await logAccess({
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'AUTH_SESION_REVOCADA',
        req,
        detalle_cambio: { ruta: req.originalUrl },
      });
      return res.status(401).json({ error: 'Sesión revocada. Inicia sesión nuevamente.' });
    }

    const roles = (usuario.roles || []).map((r) => r.nombre_rol);
    const rolPrincipal = roles.reduce(
      (actual, rol) => (JERARQUIA_ROLES[rol] > (JERARQUIA_ROLES[actual] || 0) ? rol : actual),
      null
    );
    req.user = {
      id_usuario: usuario.id_usuario,
      id_empresa: usuario.id_empresa,
      nombre_completo: usuario.nombre_completo,
      correo: usuario.correo,
      rol: rolPrincipal,
      roles,
    };

    return next();
  } catch {
    await logAccess({
      tipo_evento: 'AUTH_TOKEN_INVALIDO',
      req,
      detalle_cambio: { ruta: req.originalUrl },
    });
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requireRoles(...rolesPermitidos) {
  return authorizeRoles(...rolesPermitidos);
}

function esAdministrador(usuario) {
  if (!usuario) return false;
  const roles = (Array.isArray(usuario.roles) ? usuario.roles : [usuario.rol])
    .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
    .filter(Boolean);
  return roles.includes('Administrador');
}

function enforceTenantIsolation(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autenticación requerida' });
  }
  if (esAdministrador(req.user)) {
    return next();
  }

  const solicitado = req.body?.id_empresa ?? req.query?.id_empresa ?? req.params?.id_empresa;
  if (
    solicitado !== undefined &&
    solicitado !== null &&
    solicitado !== '' &&
    Number(solicitado) !== Number(req.user.id_empresa)
  ) {
    return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
  }

  return next();
}

module.exports = {
  getJwtSecret,
  authenticateJWT,
  requireAuth: authenticateJWT,
  requireRoles,
  enforceTenantIsolation,
  esAdministrador,
};
