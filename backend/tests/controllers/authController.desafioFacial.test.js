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

const bcrypt = require('bcrypt');
const models = require('../../models');
const authController = require('../../controllers/authController');
const {
  crearDesafioFacial,
  estadoDesafioFacial,
  limpiarDesafiosFaciales,
} = require('../../services/desafioFacialService');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const DESCRIPTOR_VALIDO = Array(128).fill(0.1);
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
const CORREO = 'ana@empresa.cr';

let HASH_CLAVE;

function cuentaActiva() {
  return {
    id_usuario: 7,
    id_empresa: 1,
    nombre_completo: 'Ana Rojas',
    correo: CORREO,
    estado: 'ACTIVO',
    password_hash: HASH_CLAVE,
    roles: [{ nombre_rol: 'Colaborador' }],
    update: jest.fn().mockResolvedValue(undefined),
  };
}

function reqFacial(body) {
  return crearReq({ body: { correo: CORREO, password: CLAVE, descriptor: DESCRIPTOR_VALIDO, liveness: LIVENESS_VALIDO, ...body } });
}

beforeAll(async () => {
  HASH_CLAVE = await bcrypt.hash(CLAVE, 4);
});

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  limpiarDesafiosFaciales();
  models.Usuario.scope.mockImplementation(() => ({
    findOne: (...args) => models.Usuario.findOne(...args),
  }));
});

test('desafío expirado (más de 60 s): 401 y no consulta la cuenta', async () => {
  const base = Date.now();
  const { desafio } = crearDesafioFacial({ correo: CORREO });
  jest.spyOn(Date, 'now').mockReturnValue(base + 2 * 60 * 1000);

  const res = crearRes();
  await authController.loginFacial(reqFacial({ desafio }), res);

  expect(res.codigo).toBe(401);
  expect(res.cuerpo.motivo).toBe('DESAFIO_EXPIRADO');
  expect(models.Usuario.findOne).not.toHaveBeenCalled();
});

test('desafío ya usado: 401 en el segundo intento', async () => {
  models.Usuario.findOne.mockResolvedValue(cuentaActiva());
  models.PerfilFacial.findOne.mockResolvedValue({ id_perfil_facial: 3, descriptor: DESCRIPTOR_VALIDO });
  const { desafio } = crearDesafioFacial({ correo: CORREO });

  const resPrimero = crearRes();
  await authController.loginFacial(reqFacial({ desafio }), resPrimero);
  expect(resPrimero.codigo).toBe(200);

  const resSegundo = crearRes();
  await authController.loginFacial(reqFacial({ desafio }), resSegundo);
  expect(resSegundo.codigo).toBe(401);
  expect(resSegundo.cuerpo.motivo).toBe('DESAFIO_USADO');
  expect(models.Usuario.findOne).toHaveBeenCalledTimes(1);
});

test('sin contraseña: 401 aunque el desafío sea vigente y el desafío no se consume', async () => {
  const { desafio } = crearDesafioFacial({ correo: CORREO });
  const res = crearRes();

  await authController.loginFacial(reqFacial({ desafio, password: undefined }), res);

  expect(res.codigo).toBe(401);
  expect(models.Usuario.findOne).not.toHaveBeenCalled();
  expect(estadoDesafioFacial(desafio)).toMatchObject({ valido: true });
});

test('sin desafío vigente: 401 con contraseña válida', async () => {
  models.Usuario.findOne.mockResolvedValue(cuentaActiva());
  const res = crearRes();

  await authController.loginFacial(reqFacial({}), res);

  expect(res.codigo).toBe(401);
  expect(res.cuerpo.motivo).toBe('SIN_DESAFIO');
  expect(models.Usuario.findOne).not.toHaveBeenCalled();
  expect(res.cookie).not.toHaveBeenCalled();
});
