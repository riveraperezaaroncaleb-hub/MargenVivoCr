'use strict';

/**
 * A5: el registro público nunca crea un usuario directamente con un rol distinto de Cliente.
 * Lo que pide un rol distinto pasa a SolicitudRegistroCuenta (PENDIENTE) hasta que un Administrador lo apruebe.
 */

jest.mock('dotenv', () => ({ config: jest.fn() }));

jest.mock('../../models', () => {
  const cache = new Map();
  const crearModelo = () => ({
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    findByPk: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id_solicitud: 1 }),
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
process.env.DATA_HASH_KEY = process.env.DATA_HASH_KEY || 'hash-key-de-pruebas-con-mas-de-32-caracteres';
process.env.DATA_ENCRYPTION_KEY = process.env.DATA_ENCRYPTION_KEY || 'a'.repeat(64);
process.env.NODE_ENV = 'test';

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

beforeEach(() => {
  models.Empresa.findByPk.mockResolvedValue({ id_empresa: 1, estado: 'ACTIVA' });
  models.Usuario.findOne.mockResolvedValue(null);
  models.SolicitudRegistroCuenta.findOne.mockResolvedValue(null);
  models.SolicitudRegistroCuenta.create.mockClear();
  models.Usuario.create.mockClear();
});

function cuerpoRegistro(rol) {
  return {
    id_empresa: 1,
    nombre_completo: 'Persona de Prueba',
    correo: 'persona.prueba@ejemplo.cr',
    identificacion: '1-1234-0567',
    departamento_area: 'Ventas',
    rol_solicitado: rol,
    password: 'ClaveSegura123!',
    acepto_terminos: true,
    acepto_privacidad: true,
  };
}

async function solicitar(cuerpo) {
  // Doble envío CSRF: token emitido por el servidor + cookie asociada (igual que el frontend).
  const emision = await fetch(`${base}/api/auth/csrf-token`);
  const { csrfToken } = await emision.json();
  const cookie = emision.headers.get('set-cookie').split(';')[0];

  const respuesta = await fetch(`${base}/api/solicitudes-registro/solicitar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(cuerpo),
  });
  return { status: respuesta.status, cuerpo: await respuesta.json().catch(() => null) };
}

describe('registro público: el rol no se asigna directamente', () => {
  test('pedir el rol Administrador se rechaza en validación y no crea nada', async () => {
    const { status } = await solicitar(cuerpoRegistro('Administrador'));

    expect(status).toBe(400);
    expect(models.SolicitudRegistroCuenta.create).not.toHaveBeenCalled();
    expect(models.Usuario.create).not.toHaveBeenCalled();
  });

  test('pedir el rol Colaborador queda como solicitud PENDIENTE, sin crear usuario', async () => {
    const { status } = await solicitar(cuerpoRegistro('Colaborador'));

    expect(status).toBe(201);
    expect(models.Usuario.create).not.toHaveBeenCalled();
    expect(models.SolicitudRegistroCuenta.create).toHaveBeenCalledTimes(1);
    expect(models.SolicitudRegistroCuenta.create.mock.calls[0][0]).toMatchObject({
      rol_solicitado: 'Colaborador',
      estado: 'PENDIENTE',
    });
  });

  test('el registro directo de cuenta (/api/auth/register) no acepta rol en el cuerpo', async () => {
    // Por código: authController.register resuelve el rol siempre como 'Cliente'.
    // Aquí se comprueba que el rol enviado no cambia la consulta de rol.
    const { status } = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cuerpoRegistro('Administrador'), rol: 'Administrador', nombre_rol: 'Administrador' }),
    }).then((r) => ({ status: r.status }));

    expect(status).not.toBe(201);
    const llamadasRol = models.Rol.findOne.mock.calls.map((c) => c[0]?.where?.nombre_rol);
    expect(llamadasRol).not.toContain('Administrador');
  });
});
