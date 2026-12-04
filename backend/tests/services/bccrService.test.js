'use strict';

jest.mock('axios');
jest.mock('../../models', () => ({
  IndicadorEconomico: {
    findOne: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
  },
}));

const axios = require('axios');
const models = require('../../models');
const bccr = require('../../services/bccrService');

const VARIABLES_BCCR = ['BCCR_EMAIL', 'BCCR_TOKEN', 'BCCR_URL'];

beforeEach(() => {
  jest.clearAllMocks();
  VARIABLES_BCCR.forEach((nombre) => delete process.env[nombre]);
  models.IndicadorEconomico.findOne.mockResolvedValue(null);
  models.IndicadorEconomico.findAll.mockResolvedValue([]);
});

describe('bccrService.obtenerTipoCambioHoy', () => {
  test('sin credenciales BCCR ni fuente alterna disponible devuelve SIN_DATOS en lugar de inventar valores', async () => {
    axios.get.mockRejectedValue(new Error('sin red'));

    const resultado = await bccr.obtenerTipoCambioHoy(1);

    expect(resultado.fuente).toBe('SIN_DATOS');
    expect(resultado.tipo_cambio_compra).toBeNull();
    expect(resultado.tipo_cambio_venta).toBeNull();
    expect(resultado.estado_sincronizacion).toBe('ERROR');
  });

  test('si hay un registro previo lo reutiliza marcándolo como ULTIMO_REGISTRO cuando no es de hoy', async () => {
    axios.get.mockRejectedValue(new Error('sin red'));
    const ultimo = {
      id_indicador: 4,
      fecha_referencia: '2001-01-01',
      tipo_cambio_compra: 500,
      tipo_cambio_venta: 510,
      fuente: 'BCCR',
      toJSON() {
        return { ...this };
      },
    };
    models.IndicadorEconomico.findOne.mockResolvedValue(ultimo);

    const resultado = await bccr.obtenerTipoCambioHoy(1);

    expect(resultado.fuente).toBe('ULTIMO_REGISTRO');
    expect(resultado.tipo_cambio_venta).toBe(510);
  });
});

describe('bccrService: timeouts y consultas externas', () => {
  test('la consulta al indicador BCCR usa timeout (no queda colgada)', async () => {
    process.env.BCCR_EMAIL = 'correo@ejemplo.cr';
    process.env.BCCR_TOKEN = 'token-de-prueba';
    axios.get.mockRejectedValue(new Error('timeout'));

    await bccr.obtenerTipoCambioHoy(1);

    const llamadaBccr = axios.get.mock.calls.find((call) => call[1] && call[1].timeout !== undefined);
    expect(llamadaBccr).toBeDefined();
    expect(typeof llamadaBccr[1].timeout).toBe('number');
    expect(llamadaBccr[1].timeout).toBeGreaterThan(0);
  });
});
