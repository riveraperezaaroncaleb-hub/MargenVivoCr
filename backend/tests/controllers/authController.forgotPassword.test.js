'use strict';

process.env.JWT_SECRET = 'x'.repeat(40);

jest.mock('../../config/database', () => ({ transaction: jest.fn() }));
jest.mock('../../models', () => ({
  Usuario: { findOne: jest.fn() },
  Rol: {},
  UsuarioRol: {},
  Empresa: {},
  ConsentimientoLegal: {},
  BitacoraAuditoriaAcceso: {},
  PasswordResetToken: { update: jest.fn(), create: jest.fn() },
  PerfilFacial: {},
}));
jest.mock('../../utils/auditLogger', () => ({ logAccess: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../utils/fieldCrypto', () => ({ indiceCiego: (valor) => `hash:${valor}` }));
jest.mock('../../services/emailService', () => ({ sendPasswordResetEmail: jest.fn() }));

const sequelize = require('../../config/database');
const models = require('../../models');
const { logAccess } = require('../../utils/auditLogger');
const { sendPasswordResetEmail } = require('../../services/emailService');
const authController = require('../../controllers/authController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

beforeEach(() => {
  jest.clearAllMocks();
  sequelize.transaction.mockResolvedValue({ commit: jest.fn(), rollback: jest.fn() });
});

afterEach(() => jest.restoreAllMocks());

describe('authController.forgotPassword', () => {
  test('mantiene respuesta genérica 200 y registra el fallo de envío en el log', async () => {
    models.Usuario.findOne.mockResolvedValue({
      id_usuario: 5,
      id_empresa: 2,
      estado: 'ACTIVO',
      correo: 'titular@empresa.cr',
      nombre_completo: 'Ana Rojas',
    });
    models.PasswordResetToken.update.mockResolvedValue([1]);
    models.PasswordResetToken.create.mockResolvedValue({});
    sendPasswordResetEmail.mockRejectedValue(
      Object.assign(new Error('Proveedor no configurado'), {
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      })
    );
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = crearRes();
    await authController.forgotPassword(crearReq({ body: { correo: 'titular@empresa.cr' } }), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo.message).toMatch(/Si el correo está registrado/i);
    expect(logAccess).toHaveBeenCalledWith(
      expect.objectContaining({ tipo_evento: 'RECUPERACION_PASSWORD_ENVIO_FALLIDO' })
    );
    expect(errorSpy).toHaveBeenCalled();
  });
});
