'use strict';

process.env.JWT_SECRET = 'x'.repeat(40);

jest.mock('../../config/database', () => ({}));
jest.mock('../../models', () => ({
  Usuario: { findOne: jest.fn(), scope: jest.fn() },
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
jest.mock('../../services/desafioFacialService', () => ({
  crearDesafioFacial: jest.fn(),
  consumirDesafioFacial: jest.fn(() => ({ valido: true, motivo: null })),
  estadoDesafioFacial: jest.fn(() => ({ valido: true, motivo: null })),
  limpiarDesafiosFaciales: jest.fn(),
}));

const bcrypt = require('bcrypt');
const models = require('../../models');
const { logAccess } = require('../../utils/auditLogger');
const authController = require('../../controllers/authController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const DESCRIPTOR_VALIDO = Array(128).fill(0.1);
const DESCRIPTOR_AJENO = Array(128).fill(0.9).map((v, i) => (i % 2 === 0 ? v : -v));
const LIVENESS_VALIDO = {
  framesAnalizados: 6,
  duracionMs: 850,
  parpadeoDetectado: true,
  movimientoCabeza: true,
  variacionProfundidad: false,
  varianzaDescriptor: 0.032,
  scoreMovimiento: 0.055,
};

const CLAVE = 'ClaveSegura123';
let HASH_CLAVE;

function cuentaActiva(roles = ['Colaborador']) {
  return {
    id_usuario: 7,
    id_empresa: 1,
    nombre_completo: 'Ana Rojas',
    correo: 'ana@empresa.cr',
    estado: 'ACTIVO',
    password_hash: HASH_CLAVE,
    roles: roles.map((nombre_rol) => ({ nombre_rol })),
    update: jest.fn().mockResolvedValue(undefined),
  };
}

beforeAll(async () => {
  HASH_CLAVE = await bcrypt.hash(CLAVE, 4);
});

beforeEach(() => {
  jest.clearAllMocks();
  // authController usa Usuario.scope('withPassword').findOne(...)
  models.Usuario.scope.mockImplementation(() => ({
    findOne: (...args) => models.Usuario.findOne(...args),
  }));
});

describe('authController.loginFacial: validación de entrada', () => {
  test('400 si no llega el correo y no consulta ninguna cuenta', async () => {
    const res = crearRes();
    await authController.loginFacial(crearReq({ body: { descriptor: DESCRIPTOR_VALIDO } }), res);
    expect(res.codigo).toBe(400);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
  });

  test('400 si el descriptor no tiene 128 valores numéricos', async () => {
    const res = crearRes();
    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: [1, 2, 3] } }),
      res
    );
    expect(res.codigo).toBe(400);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
  });
});

describe('authController.loginFacial: segundo factor de contraseña', () => {
  test('401 si no llega la contraseña y no consulta la cuenta', async () => {
    const res = crearRes();
    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO } }),
      res
    );
    expect(res.codigo).toBe(401);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
  });

  test('contraseña incorrecta con rostro correcto: 401 y no se consulta el perfil facial', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva());
    models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });
    const res = crearRes();

    await authController.loginFacial(
      crearReq({
        body: { correo: 'ana@empresa.cr', password: 'OtraClave999', descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO },
      }),
      res
    );

    expect(res.codigo).toBe(401);
    expect(res.cuerpo).toEqual({ error: 'Credenciales inválidas' });
    expect(models.PerfilFacial.findOne).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(logAccess).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_evento: 'LOGIN_FACIAL_FALLIDO',
        id_usuario: 7,
        detalle_cambio: expect.objectContaining({ motivo: 'Contraseña incorrecta' }),
      })
    );
  });

  test('contraseña correcta con rostro que no coincide: 401 (el rostro también es obligatorio)', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva());
    models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });
    const res = crearRes();

    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_AJENO, liveness: LIVENESS_VALIDO } }),
      res
    );

    expect(res.codigo).toBe(401);
    expect(res.cookie).not.toHaveBeenCalled();
  });
});

describe('authController.loginFacial: aislamiento por cuenta (corrección cross-tenant)', () => {
  test('busca la cuenta por correo y compara SOLO contra el perfil de esa cuenta', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva());
    models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });

    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO } }),
      crearRes()
    );

    expect(models.Usuario.findOne.mock.calls[0][0].where).toEqual({
      correo_hash: 'hash:ana@empresa.cr',
      estado: 'ACTIVO',
    });
    expect(models.PerfilFacial.findOne.mock.calls[0][0].where).toEqual({
      id_usuario: 7,
      id_empresa: 1,
      consentimiento_biometrico: true,
    });
    // Nunca debe listar perfiles de todas las cuentas.
    expect(models.PerfilFacial.findAll).toBeUndefined();
  });

  test('cuenta inexistente o inactiva: 401 genérico y no se consultan perfiles', async () => {
    models.Usuario.findOne.mockResolvedValue(null);
    const res = crearRes();

    await authController.loginFacial(
      crearReq({ body: { correo: 'nadie@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO } }),
      res
    );

    expect(res.codigo).toBe(401);
    expect(res.cuerpo).toEqual({ error: 'Rostro no reconocido' });
    expect(models.PerfilFacial.findOne).not.toHaveBeenCalled();
  });

  test('cuenta sin perfil facial con consentimiento: 401 y bitácora de intento fallido', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva());
    models.PerfilFacial.findOne.mockResolvedValue(null);
    const res = crearRes();

    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO } }),
      res
    );

    expect(res.codigo).toBe(401);
    expect(models.PerfilFacial.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id_usuario: 7, id_empresa: 1, consentimiento_biometrico: true },
      })
    );
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'LOGIN_FACIAL_FALLIDO' }));
  });

  test('rostro que no coincide con el perfil de la cuenta: 401 y sin cookie de sesión', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva());
    models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });
    const res = crearRes();

    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_AJENO, liveness: LIVENESS_VALIDO } }),
      res
    );

    expect(res.codigo).toBe(401);
    expect(res.cookie).not.toHaveBeenCalled();
    expect(logAccess).toHaveBeenCalledWith(
      expect.objectContaining({ tipo_evento: 'LOGIN_FACIAL_FALLIDO', id_usuario: 7 })
    );
  });
});

describe('authController.loginFacial: inicio de sesión exitoso', () => {
  test('rechaza foto estática (sin prueba de vida o varianza nula) con 401 sin consultar usuario', async () => {
    const res = crearRes();
    await authController.loginFacial(
      crearReq({
        body: {
          correo: 'ana@empresa.cr',
          password: CLAVE,
          descriptor: DESCRIPTOR_VALIDO,
          liveness: { ...LIVENESS_VALIDO, varianzaDescriptor: 0, parpadeoDetectado: false, movimientoCabeza: false },
        },
      }),
      res
    );
    expect(res.codigo).toBe(401);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'LOGIN_FACIAL_FALLIDO' }));
  });

  test('rechaza liveness ausente con 401 sin consultar usuario', async () => {
    const res = crearRes();
    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_VALIDO } }),
      res
    );
    expect(res.codigo).toBe(401);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
  });

  test('no acepta banderas de liveness con valores truthy no booleanos', async () => {
    const res = crearRes();
    await authController.loginFacial(
      crearReq({
        body: {
          correo: 'ana@empresa.cr',
          password: CLAVE,
          descriptor: DESCRIPTOR_VALIDO,
          liveness: {
            ...LIVENESS_VALIDO,
            parpadeoDetectado: 'true',
            movimientoCabeza: 1,
            variacionProfundidad: 'si',
          },
        },
      }),
      res
    );
    expect(res.codigo).toBe(401);
    expect(models.Usuario.findOne).not.toHaveBeenCalled();
  });

  test('emite cookie HttpOnly y responde con el rol de mayor privilegio', async () => {
    models.Usuario.findOne.mockResolvedValue(cuentaActiva(['Cliente', 'Administrador']));
    models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });
    const res = crearRes();

    await authController.loginFacial(
      crearReq({ body: { correo: 'ana@empresa.cr', password: CLAVE, descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO } }),
      res
    );

    expect(res.codigo).toBe(200);
    expect(res.cuerpo.usuario.rol).toBe('Administrador');
    expect(res.cookie).toHaveBeenCalledWith(
      'access_token',
      expect.any(String),
      expect.objectContaining({ httpOnly: true, sameSite: 'strict' })
    );
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'LOGIN_FACIAL_EXITOSO' }));
  });
});
