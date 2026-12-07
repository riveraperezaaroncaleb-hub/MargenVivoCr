'use strict';

jest.mock('dotenv', () => ({ config: jest.fn() }));

jest.mock('../../models', () => {
  const cache = new Map();
  const crearModelo = () => ({
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    findByPk: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
    sum: jest.fn().mockResolvedValue(0),
    destroy: jest.fn().mockResolvedValue(1),
    update: jest.fn().mockResolvedValue([1]),
  });

  return new Proxy(
    {},
    {
      get(_target, propiedad) {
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
delete process.env.COOKIE_SECURE;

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

async function pedir(ruta, opciones = {}) {
  const respuesta = await fetch(`${base}${ruta}`, opciones);
  const texto = await respuesta.text();
  let cuerpo = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    cuerpo = texto;
  }
  return { status: respuesta.status, cuerpo, headers: respuesta.headers };
}

function tokenPara(rol = 'Cliente') {
  return jwt.sign(
    { id_usuario: 5, id_empresa: 1, tv: 0 },
    process.env.JWT_SECRET,
    { issuer: 'margenvivo-api', audience: 'margenvivo-client', expiresIn: '5m' }
  );
}

describe('HTTP: autenticación, CSRF y RBAC', () => {
  test('una ruta protegida sin token responde 401', async () => {
    const { status, cuerpo } = await pedir('/api/ventas');
    expect(status).toBe(401);
    expect(cuerpo.error).toMatch(/Token de autenticación requerido/i);
  });

  test('un Cliente autenticado no accede al catálogo (403)', async () => {
    models.Usuario.findByPk.mockResolvedValue({
      id_usuario: 5,
      id_empresa: 1,
      estado: 'ACTIVO',
      token_version: 0,
      nombre_completo: 'Cliente de prueba',
      correo: 'cliente@example.com',
      roles: [{ nombre_rol: 'Cliente' }],
    });

    const { status, cuerpo } = await pedir('/api/catalogo/items', {
      headers: { Authorization: `Bearer ${tokenPara('Cliente')}` },
    });

    expect(status).toBe(403);
    expect(cuerpo.error).toMatch(/rol no autorizado/i);
  });

  test('POST sin token CSRF se rechaza antes de llegar al controlador', async () => {
    const { status, cuerpo } = await pedir('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'a@example.com', password: 'x' }),
    });

    expect(status).toBe(403);
    expect(cuerpo.error).toMatch(/CSRF/i);
  });

  test('GET /api/auth/csrf-token entrega token y permite validar el body con 400', async () => {
    const emision = await pedir('/api/auth/csrf-token');
    expect(emision.status).toBe(200);
    expect(emision.cuerpo.csrfToken).toMatch(/^[a-f0-9]{64}$/);

    const setCookie = emision.headers.get('set-cookie');
    const cookie = setCookie.split(';')[0];

    const { status, cuerpo } = await pedir('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': emision.cuerpo.csrfToken,
      },
      body: JSON.stringify({ correo: 'no-es-un-correo', password: '' }),
    });

    expect(status).toBe(400);
    expect(cuerpo.error).toBe('Error de validación');
    expect(Array.isArray(cuerpo.detalles)).toBe(true);
  });

  test('CORS rechaza orígenes fuera de la allowlist', async () => {
    const { status, cuerpo } = await pedir('/api/auth/csrf-token', {
      headers: { Origin: 'https://sitio-malicioso.example' },
    });

    expect(status).toBe(403);
    expect(cuerpo.error).toMatch(/Origen no permitido/i);
  });

  test('CORS permite el origen de desarrollo configurado', async () => {
    const { status, headers } = await pedir('/api/auth/csrf-token', {
      headers: { Origin: 'http://localhost:5173' },
    });

    expect(status).toBe(200);
    expect(headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
  });

  test('una ruta inexistente responde 404 JSON', async () => {
    const { status, cuerpo } = await pedir('/api/ruta-inexistente');
    expect(status).toBe(404);
    expect(cuerpo).toEqual({ error: 'Recurso no encontrado' });
  });
});
