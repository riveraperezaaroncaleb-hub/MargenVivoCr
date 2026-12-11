'use strict';

const VARIABLES_REQUERIDAS_PRODUCCION = ['RESEND_API_KEY'];

function validarEntornoProduccion(env = process.env) {
  if (env.NODE_ENV !== 'production') return;

  const faltantes = VARIABLES_REQUERIDAS_PRODUCCION.filter(
    (nombre) => !String(env[nombre] || '').trim()
  );

  if (faltantes.length > 0) {
    const err = new Error(
      `Configuración inválida: falta la variable de entorno ${faltantes.join(', ')}. ` +
        'El servidor no iniciará en producción sin ella.'
    );
    err.code = 'ENTORNO_PRODUCCION_INCOMPLETO';
    err.variables_faltantes = faltantes;
    throw err;
  }
}

module.exports = { validarEntornoProduccion, VARIABLES_REQUERIDAS_PRODUCCION };
