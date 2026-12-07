'use strict';

jest.mock('axios', () => ({ get: jest.fn() }));

const axios = require('axios');
const { obtenerMercadoGlobal } = require('../../services/mercadoService');

function cotizacion(precio, extra = {}) {
  return {
    data: {
      chart: {
        result: [
          {
            meta: {
              regularMarketPrice: precio,
              chartPreviousClose: 100,
              currency: 'USD',
              regularMarketTime: 1700000000,
              ...extra,
            },
          },
        ],
      },
    },
  };
}

describe('obtenerMercadoGlobal', () => {
  // El módulo guarda caché en memoria; las pruebas van en orden y comparten el módulo cargado.
  it('arma los items con variación reportada y marca los instrumentos fallidos', async () => {
    axios.get.mockImplementation(async (url) => {
      if (url.includes('GC%3DF')) throw new Error('caída de red');
      return cotizacion(110, { regularMarketChangePercent: 2.5 });
    });

    const r = await obtenerMercadoGlobal();

    expect(r.fuente).toBe('Yahoo Finance');
    expect(r.items).toHaveLength(4);
    expect(r.no_disponibles).toEqual(['GC=F']);
    expect(r.items[0]).toMatchObject({ valor: 110, variacion_pct: 2.5, moneda: 'USD' });
    expect(r.items[0].actualizado_en).toBe(new Date(1700000000 * 1000).toISOString());
  });

  it('usa la sesión anterior para calcular la variación cuando Yahoo no la informa', async () => {
    axios.get.mockReset();
    axios.get.mockResolvedValue(cotizacion(90));
    // Forzar recarga de la caché expirándola a través del módulo aislado.
    jest.resetModules();
    jest.doMock('axios', () => ({ get: axios.get }));
    const fresco = require('../../services/mercadoService');

    const r = await fresco.obtenerMercadoGlobal();

    expect(r.items[0].variacion_pct).toBeCloseTo(-10, 5);
  });

  it('usa la caché mientras no expire y no vuelve a consultar', async () => {
    axios.get.mockClear();
    await obtenerMercadoGlobal();
    const llamadas = axios.get.mock.calls.length;
    await obtenerMercadoGlobal();
    expect(axios.get.mock.calls.length).toBe(llamadas);
  });

  it('lanza error si ningún instrumento responde', async () => {
    jest.resetModules();
    jest.doMock('axios', () => ({ get: jest.fn().mockRejectedValue(new Error('offline')) }));
    const sinDatos = require('../../services/mercadoService');

    await expect(sinDatos.obtenerMercadoGlobal()).rejects.toThrow('No se pudo obtener ninguna cotización real');
  });

  it('descarta cotizaciones inválidas (precio no positivo)', async () => {
    jest.resetModules();
    jest.doMock('axios', () => ({ get: jest.fn().mockResolvedValue(cotizacion(0)) }));
    const invalidas = require('../../services/mercadoService');

    await expect(invalidas.obtenerMercadoGlobal()).rejects.toThrow('No se pudo obtener ninguna cotización real');
  });
});
