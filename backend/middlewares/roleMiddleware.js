'use strict';

const { logAccess } = require('../utils/auditLogger');

/**
 * Middleware RBAC: restringe el acceso a los roles permitidos.
 * Ejemplo: authorizeRoles('Administrador', 'Auditor')
 */
function authorizeRoles(...rolesPermitidos) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Autenticación requerida' });
    }

    const userRoles = (Array.isArray(req.user.roles) ? req.user.roles : [req.user.rol])
      .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
      .filter(Boolean);
    const autorizado = userRoles.some((rol) => rolesPermitidos.includes(rol));

    if (!autorizado) {
      await logAccess({
        id_empresa: req.user.id_empresa,
        id_usuario: req.user.id_usuario,
        tipo_evento: 'RBAC_ACCESO_DENEGADO',
        req,
        detalle_cambio: {
          ruta: req.originalUrl,
          roles_requeridos: rolesPermitidos,
          roles_usuario: userRoles,
        },
      });
      return res.status(403).json({ error: 'Acceso denegado: rol no autorizado' });
    }

    return next();
  };
}

module.exports = { authorizeRoles };
