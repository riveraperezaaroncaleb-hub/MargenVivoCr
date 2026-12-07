'use strict';

/**
 * Revocación de sesión: un JWT emitido antes del logout debe dejar de funcionar.
 *
 * Se simula una tabla `usuarios` en memoria con la columna `token_version`, y se usan
 * reales: authController.login/logout, authenticateJWT y jsonwebtoken.
 */

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.NODE_ENV = 'test';
delete process.env.COOKIE_SECURE;

const mockUsuarios = new Map();

jest.mock('../../config/database', () => ({}));
jest.mock('../../models', () => ({
  Usuario: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    increment: jest.fn(),
    scope: jest.fn(),
  },
  Rol: {},
  UsuarioRol: {},
  Empresa: {},
  ConsentimientoLegal: {},
  BitacoraAuditoriaAcceso: {},
  PasswordResetToken: {},
  PerfilFacial: { findOne: jest.fn() },
}));
jest.mock('../../utils/auditLogger', () => ({ logAccess: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/fieldCrypto', () => ({ indiceCiego: (valor) => `hash:${valor}` }));
jest.mock('../../services/emailService', () => ({ sendPasswordResetEmail: jest.fn() }));

const jwt = require('jsonwebtoken');
const models = require('../../models');
const authController = require('../../controllers/authController');
const { authenticateJWT } = require('../../middlewares/authMiddleware');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const ID_USUARIO = 7;
const ID_EMPRESA = 1;

/** Simula la fila de usuarios (copia en cada lectura, como un ORM real). */
function registrarFilaUsuario(tokenVersion = 0) {
  mockUsuarios.set(ID_USUARIO, {
    id_usuario: ID_USUARIO,
    id_empresa: ID_EMPRESA,
    nombre_completo: 'Ana Rojas',
    correo: 'ana@empresa.cr',
    estado: 'ACTIVO',
    token_version: tokenVersion,
    roles: [{ nombre_rol: 'Colaborador' }],
  });
}

function filaComoInstancia(id) {
  const fila = mockUsuarios.get(id);
  if (!fila) return null;
  return {
    ...fila,
    roles: fila.roles,
    update: jest.fn(async (cambios) => Object.assign(fila, cambios)),
  };
}

function extraerCookie(res, nombre) {
  const llamada = res.cookie.mock.calls.find(([n]) => n === nombre);
  return llamada ? llamada[1] : null;
}

/** Ejecuta authenticateJWT con el token dado y devuelve la respuesta o `next`. */
async function validarToken(token) {
  const req = crearReq({ body: {} });
  req.cookies = { access_token: token };
  req.get = () => undefined;
  req.originalUrl = '/api/ventas';
  const res = crearRes();
  let siguiente = false;
  await authenticateJWT(req, res, () => {
    siguiente = true;
  });
  return { siguiente, res, req };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUsuarios.clear();
  registrarFilaUsuario(0);

  models.Usuario.scope.mockImplementation(() => ({
    findOne: (...args) => models.Usuario.findOne(...args),
  }));
  models.Usuario.findOne.mockImplementation(async () => filaComoInstancia(ID_USUARIO));
  models.Usuario.findByPk.mockImplementation(async (id) => filaComoInstancia(id));
  models.Usuario.increment.mockImplementation(async (campo, { by = 1, where }) => {
    const fila = mockUsuarios.get(where.id_usuario);
    fila[campo] += by;
    return fila;
  });
});

describe('revocación de sesión por token_version', () => {
  test('el JWT emitido en login funciona mientras no haya logout', async () => {
    const reqLogin = crearReq({ body: { correo: 'ana@empresa.cr', password: 'irrelevante' } });
    reqLogin.cookies = {};
    const resLogin = crearRes();
    // Contraseña válida: se simula bcrypt.compare mediante el hash real generado en el test.
    const bcrypt = require('bcrypt');
    const hash = await bcrypt.hash('ClaveSegura123', 4);
    models.Usuario.findOne.mockImplementation(async () => ({
      ...filaComoInstancia(ID_USUARIO),
      password_hash: hash,
    }));
    reqLogin.body.password = 'ClaveSegura123';

    await authController.login(reqLogin, resLogin);
    const token = extraerCookie(resLogin, 'access_token');
    expect(token).toBeTruthy();

    const { siguiente } = await validarToken(token);
    expect(siguiente).toBe(true);
  });

  test('después de logout, el JWT anterior responde 401 aunque no haya expirado', async () => {
    // Token emitido antes del logout (versión 0)
    const tokenViejo = jwt.sign(
      { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA, tv: 0 },
      process.env.JWT_SECRET,
      { expiresIn: '8h', issuer: 'margenvivo-api', audience: 'margenvivo-client' }
    );

    const antes = await validarToken(tokenViejo);
    expect(antes.siguiente).toBe(true);

    // Logout con ese mismo token
    const reqLogout = crearReq({
      user: { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA, roles: ['Colaborador'] },
    });
    const resLogout = crearRes();
    await authController.logout(reqLogout, resLogout);
    expect(resLogout.codigo).toBe(200);
    expect(models.Usuario.increment).toHaveBeenCalledWith('token_version', {
      by: 1,
      where: { id_usuario: ID_USUARIO },
    });
    expect(mockUsuarios.get(ID_USUARIO).token_version).toBe(1);

    // El token viejo sigue firmado y vigente en el tiempo, pero ya no autentica
    const despues = await validarToken(tokenViejo);
    expect(despues.siguiente).toBe(false);
    expect(despues.res.codigo).toBe(401);
    expect(despues.res.cuerpo.error).toMatch(/revocada/i);
  });

  test('un login posterior al logout emite un token válido con la nueva versión', async () => {
    mockUsuarios.get(ID_USUARIO).token_version = 1;
    const tokenNuevo = jwt.sign(
      { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA, tv: 1 },
      process.env.JWT_SECRET,
      { expiresIn: '8h', issuer: 'margenvivo-api', audience: 'margenvivo-client' }
    );
    const { siguiente } = await validarToken(tokenNuevo);
    expect(siguiente).toBe(true);
  });

  test('un token sin claim tv (emitido antes de la migración) sigue válido si la versión es 0', async () => {
    const tokenLegado = jwt.sign(
      { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA },
      process.env.JWT_SECRET,
      { expiresIn: '8h', issuer: 'margenvivo-api', audience: 'margenvivo-client' }
    );
    const { siguiente } = await validarToken(tokenLegado);
    expect(siguiente).toBe(true);
  });

  test('un token sin claim tv queda revocado tras el primer logout', async () => {
    const tokenLegado = jwt.sign(
      { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA },
      process.env.JWT_SECRET,
      { expiresIn: '8h', issuer: 'margenvivo-api', audience: 'margenvivo-client' }
    );
    mockUsuarios.get(ID_USUARIO).token_version = 1;
    const { siguiente, res } = await validarToken(tokenLegado);
    expect(siguiente).toBe(false);
    expect(res.codigo).toBe(401);
  });

  test('logout limpia las cookies de sesión', async () => {
    const res = crearRes();
    await authController.logout(
      crearReq({ user: { id_usuario: ID_USUARIO, id_empresa: ID_EMPRESA, roles: ['Colaborador'] } }),
      res
    );
    expect(res.clearCookie).toHaveBeenCalledWith('access_token', expect.any(Object));
    expect(res.clearCookie).toHaveBeenCalledWith('csrf_token', expect.any(Object));
  });
});
