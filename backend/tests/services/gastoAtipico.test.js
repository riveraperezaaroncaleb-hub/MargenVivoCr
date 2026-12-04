'use strict';

/**
 * C2: un gasto que supera en más de 25 % el promedio histórico de su categoría genera alerta.
 */

jest.mock('../../config/database', () => ({}));
jest.mock('../../services/bccrService', () => ({ obtenerTipoCambioHoy: jest.fn() }));
jest.mock('../../models', () => ({
  GastoOperativo: { findAll: jest.fn(), sum: jest.fn() },
  AlertaAnomalia: { create: jest.fn() },
  CategoriaOperativa: { findOne: jest.fn() },
}));

const models = require('../../models');
const finance = require('../../services/financeEngineService');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('esGastoAtipico (regla del 25 %)', () => {
  test('un gasto al 26 % sobre el promedio es atípico', () => {
    expect(finance.esGastoAtipico(126, 100)).toBe(true);
  });

  test('un gasto al 24 % sobre el promedio no es atípico', () => {
    expect(finance.esGastoAtipico(124, 100)).toBe(false);
  });

  test('exactamente 25 % no supera el umbral (es "más de 25 %")', () => {
    expect(finance.esGastoAtipico(125, 100)).toBe(false);
  });

  test('sin promedio válido no se genera alerta', () => {
    expect(finance.esGastoAtipico(500, 0)).toBe(false);
    expect(finance.esGastoAtipico(NaN, 100)).toBe(false);
  });

  test('el umbral es 25 y es exportado', () => {
    expect(finance.UMBRAL_GASTO_ATIPICO_PCT).toBe(25);
  });
});

describe('evaluarGastoAtipico', () => {
  const gastoBase = { id_gasto: 900, id_empresa: 1, id_categoria: 3 };

  test('genera una AlertaAnomalia ABIERTA cuando el gasto al 26 % supera el promedio histórico', async () => {
    models.GastoOperativo.findAll.mockResolvedValue([{ monto: 100 }, { monto: 100 }, { monto: 100 }]);
    models.AlertaAnomalia.create.mockResolvedValue({ id_alerta: 1 });

    const alerta = await finance.evaluarGastoAtipico({ ...gastoBase, monto: 126 });

    expect(alerta).toEqual({ id_alerta: 1 });
    expect(models.AlertaAnomalia.create).toHaveBeenCalledTimes(1);
    expect(models.AlertaAnomalia.create.mock.calls[0][0]).toMatchObject({
      id_empresa: 1,
      id_gasto: 900,
      estado: 'ABIERTA',
      severidad: 'ALTA',
    });
  });

  test('no genera alerta cuando el gasto al 24 % queda dentro del margen', async () => {
    models.GastoOperativo.findAll.mockResolvedValue([{ monto: 100 }, { monto: 100 }, { monto: 100 }]);

    const alerta = await finance.evaluarGastoAtipico({ ...gastoBase, monto: 124 });

    expect(alerta).toBeNull();
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });

  test('el historial se consulta solo de la misma empresa y categoría, excluyendo el gasto actual', async () => {
    models.GastoOperativo.findAll.mockResolvedValue([]);

    await finance.evaluarGastoAtipico({ ...gastoBase, monto: 999 });

    const where = models.GastoOperativo.findAll.mock.calls[0][0].where;
    expect(where.id_empresa).toBe(1);
    expect(where.id_categoria).toBe(3);
    expect(where.id_gasto).toBeDefined();
  });

  test('sin historial de la categoría no genera alerta', async () => {
    models.GastoOperativo.findAll.mockResolvedValue([]);

    const alerta = await finance.evaluarGastoAtipico({ ...gastoBase, monto: 999999 });

    expect(alerta).toBeNull();
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });
});
