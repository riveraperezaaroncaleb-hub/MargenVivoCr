'use strict';

/**
 * C4: la bitácora de auditoría y las ejecuciones de n8n solo las leen Administrador y Auditor.
 * Colaborador y Cliente reciben 403 desde el backend, aunque la página no esté en su menú.
 */

jest.mock('dotenv', () => ({ config: jest.fn() }));

jest.mock('../../models', () => {
  const cache = new Map();
  const crearModelo = () => ({
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    findByPk: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
    update: jest.fn().mockResolvedValue([1]),
  });
  return new Proxy(
    {},
    {
      get(_t, propiedad) {
        if (propiedad === '__esModule') return false;
        if (propiedad === 'sequelize') return { transaction: jest.fn() };
        if (typeof propiedad !== 'string') return undefined;
        if (!cache.has(propiedad)) cache.set(propiedad, crearModelo());
        return cache.get(propiedad);
      },
    }
  );
});

process.env.JWT_SECRET = 'secreto-de-pruebas-http-con-mas-de-32-caracteres';
process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const app = require('../../app');
const models = require('../../models');

let server;
let base;

beforeAll(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function tokenPara() {
  return jwt.sign({ id_usuario: 5, id_empresa: 1, tv: 0 }, process.env.JWT_SECRET, {
    issuer: 'margenvivo-api',
    audience: 'margenvivo-client',
    expiresIn: '5m',
  });
}

function usuarioConRol(nombreRol) {
  models.Usuario.findByPk.mockResolvedValue({
    id_usuario: 5,
    id_empresa: 1,
    estado: 'ACTIVO',
    token_version: 0,
    nombre_completo: 'Usuario de prueba',
    correo: 'prueba@example.com',
    roles: [{ nombre_rol: nombreRol }],
  });
}

async function get(ruta) {
  const respuesta = await fetch(`${base}${ruta}`, { headers: { Authorization: `Bearer ${tokenPara()}` } });
  return respuesta.status;
}

const RUTAS = ['/api/bitacora-accesos', '/api/ejecuciones-n8n'];

describe.each(RUTAS)('GET %s: control por rol', (ruta) => {
  test('Colaborador recibe 403', async () => {
    usuarioConRol('Colaborador');
    expect(await get(ruta)).toBe(403);
  });

  test('Cliente recibe 403', async () => {
    usuarioConRol('Cliente');
    expect(await get(ruta)).toBe(403);
  });

  test('Auditor puede leer (200)', async () => {
    usuarioConRol('Auditor');
    expect(await get(ruta)).toBe(200);
  });
});

test('la lectura de bitácora de un Auditor usa la empresa del token', async () => {
  usuarioConRol('Auditor');
  await get('/api/bitacora-accesos?id_empresa=999');
  const where = models.BitacoraAuditoriaAcceso.findAll.mock.calls.at(-1)[0].where;
  expect(where.id_empresa).toBe(1);
});
