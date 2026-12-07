'use strict';

jest.mock('../../config/database', () => ({ authenticate: jest.fn() }));

const sequelize = require('../../config/database');
const { healthCheck } = require('../../controllers/healthController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

beforeEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

describe('healthController.healthCheck', () => {
  test('200 con database "up" cuando la base de datos responde', async () => {
    sequelize.authenticate.mockResolvedValue(undefined);
    const res = crearRes();

    await healthCheck(crearReq(), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo).toEqual(
      expect.objectContaining({ status: 'ok', database: 'up', servicio: 'margenvivo-api' })
    );
    expect(typeof res.cuerpo.uptime_s).toBe('number');
    expect(new Date(res.cuerpo.timestamp).toString()).not.toBe('Invalid Date');
  });

  test('503 con estado degradado cuando la base de datos falla, sin filtrar el mensaje interno', async () => {
    sequelize.authenticate.mockRejectedValue(new Error('ECONNREFUSED 10.0.0.5:3306 password=secreto'));
    const res = crearRes();

    await healthCheck(crearReq(), res);

    expect(res.codigo).toBe(503);
    expect(res.cuerpo.status).toBe('degraded');
    expect(res.cuerpo.database).toBe('down');
    expect(JSON.stringify(res.cuerpo)).not.toMatch(/ECONNREFUSED|secreto|10\.0\.0\.5/);
  });

  test('503 si la base de datos no responde dentro del tiempo límite', async () => {
    jest.useFakeTimers();
    sequelize.authenticate.mockReturnValue(new Promise(() => {}));
    const res = crearRes();

    const ejecucion = healthCheck(crearReq(), res);
    await jest.advanceTimersByTimeAsync(3000);
    await ejecucion;

    expect(res.codigo).toBe(503);
    expect(res.cuerpo.database).toBe('down');
    jest.useRealTimers();
  });
});
