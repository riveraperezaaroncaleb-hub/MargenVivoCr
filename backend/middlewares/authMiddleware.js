'use strict';

const jwt = require('jsonwebtoken');
const { Usuario, Rol } = require('../models');
const { logAccess } = require('../utils/auditLogger');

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

    const roles = (usuario.roles || []).map((r) => r.nombre_rol);
    req.user = {
      id_usuario: usuario.id_usuario,
      id_empresa: usuario.id_empresa,
      nombre_completo: usuario.nombre_completo,
      correo: usuario.correo,
      rol: decoded.rol || roles[0] || null,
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

module.exports = {
  getJwtSecret,
  authenticateJWT,
  requireAuth: authenticateJWT,
};
