'use strict';

/**
 * Mapea errores comunes de Sequelize a códigos HTTP 400 o 500
 * sin exponer detalles internos en producción (OWASP A05).
 */
function handleSequelizeError(res, err) {
  if (
    err.name === 'SequelizeValidationError' ||
    err.name === 'SequelizeUniqueConstraintError' ||
    err.name === 'SequelizeForeignKeyConstraintError'
  ) {
    const detalles = err.errors ? err.errors.map((e) => e.message) : ['Solicitud inválida'];
    return res.status(400).json({ error: 'Datos inválidos', detalles });
  }

  const isProd = process.env.NODE_ENV === 'production';
  return res.status(500).json({
    error: 'Error interno del servidor',
    ...(isProd ? {} : { detalle: err.message }),
  });
}

module.exports = { handleSequelizeError };
