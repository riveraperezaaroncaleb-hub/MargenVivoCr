'use strict';

/**
 * C1: si BCCR falla, el primer respaldo es el último tipo de cambio guardado en indicadores_economicos.
 * La API externa solo se usa si la base no tiene ningún registro.
 */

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

const FX_URL_SUBSTRING = 'open.er-api.com';

beforeEach(() => {
  jest.clearAllMocks();
  process.env.BCCR_EMAIL = 'correo-de-prueba@ejemplo.cr';
  process.env.BCCR_TOKEN = 'token-de-prueba';
  // BCCR falla siempre (red caída o credenciales rechazadas).
  axios.get.mockRejectedValue(new Error('BCCR no responde'));
});

afterEach(() => {
  delete process.env.BCCR_EMAIL;
  delete process.env.BCCR_TOKEN;
});

function llamadasAFuenteExterna() {
  return axios.get.mock.calls.filter(([url]) => String(url).includes(FX_URL_SUBSTRING));
}

describe('bccrService: respaldo con la base de datos cuando BCCR falla', () => {
  test('devuelve el último valor guardado y no consulta la API externa', async () => {
    const ultimo = {
      id_indicador: 77,
      id_empresa: 1,
      fuente: 'BCCR',
      fecha_referencia: '2026-12-01',
      tipo_cambio_compra: 508.5,
      tipo_cambio_venta: 512.25,
      toJSON() {
        return {
          id_indicador: this.id_indicador,
          id_empresa: this.id_empresa,
          fuente: this.fuente,
          fecha_referencia: this.fecha_referencia,
          tipo_cambio_compra: this.tipo_cambio_compra,
          tipo_cambio_venta: this.tipo_cambio_venta,
        };
      },
    };
    models.IndicadorEconomico.findOne.mockResolvedValue(ultimo);

    const resultado = await bccr.obtenerTipoCambioHoy(1);

    expect(resultado.tipo_cambio_compra).toBe(508.5);
    expect(resultado.tipo_cambio_venta).toBe(512.25);
    expect(resultado.fuente).toBe('ULTIMO_REGISTRO');
    expect(resultado.fecha_referencia).toBe('2026-12-01');
    expect(llamadasAFuenteExterna()).toHaveLength(0);
    expect(models.IndicadorEconomico.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id_empresa: 1 }, order: [['fecha_referencia', 'DESC']] })
    );
  });

  test('si la base no tiene registros, usa la fuente externa alterna como segundo respaldo', async () => {
    models.IndicadorEconomico.findOne.mockResolvedValue(null);
    axios.get.mockImplementation(async (url) => {
      if (String(url).includes(FX_URL_SUBSTRING)) {
        return { data: { rates: { CRC: 510 }, time_last_update_utc: 'hoy' } };
      }
      throw new Error('BCCR no responde');
    });

    const resultado = await bccr.obtenerTipoCambioHoy(1);

    expect(resultado.fuente).toBe('open.er-api.com');
    expect(resultado.tipo_cambio_venta).toBe(510);
    expect(llamadasAFuenteExterna().length).toBeGreaterThan(0);
  });
});
