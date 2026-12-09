'use strict';

const { debeAlertarRunwayPreventivo } = require('../services/financeEngineService');

describe('runway preventivo por tiempo_entrega proveedor', () => {
  test('igual: no alerta cuando dias de cobertura es igual al tiempo_entrega', () => {
    expect(debeAlertarRunwayPreventivo(5, 5)).toBe(false);
  });

  test('mayor: no alerta cuando dias de cobertura es mayor al tiempo_entrega', () => {
    expect(debeAlertarRunwayPreventivo(8, 5)).toBe(false);
  });

  test('menor: alerta cuando dias de cobertura es menor al tiempo_entrega', () => {
    expect(debeAlertarRunwayPreventivo(3, 5)).toBe(true);
  });
});
