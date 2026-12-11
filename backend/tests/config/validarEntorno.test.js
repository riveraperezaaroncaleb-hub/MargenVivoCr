'use strict';

const { validarEntornoProduccion } = require('../../config/validarEntorno');

describe('validarEntornoProduccion', () => {
  test('en producción sin RESEND_API_KEY lanza un error que nombra la variable', () => {
    expect(() => validarEntornoProduccion({ NODE_ENV: 'production' })).toThrow(/RESEND_API_KEY/);
  });

  test('en producción con RESEND_API_KEY definida no lanza', () => {
    expect(() =>
      validarEntornoProduccion({ NODE_ENV: 'production', RESEND_API_KEY: 'clave-de-prueba' })
    ).not.toThrow();
  });

  test('en desarrollo no exige RESEND_API_KEY', () => {
    expect(() => validarEntornoProduccion({ NODE_ENV: 'development' })).not.toThrow();
  });
});
