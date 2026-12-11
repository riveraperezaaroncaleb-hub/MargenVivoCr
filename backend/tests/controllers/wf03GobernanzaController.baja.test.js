'use strict';

jest.mock('../../models', () => ({ Usuario: { findByPk: jest.fn() } }));
jest.mock('../../services/gobernanzaService', () => ({
  registrarConsentimiento: jest.fn(),
  anonimizarUsuario: jest.fn(),
}));
jest.mock('../../services/emailService', () => ({
  sendConstanciaGobernanzaEmail: jest.fn(),
}));
jest.mock('../../services/n8nExecutionService', () => ({
  registrarEjecucion: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../utils/auditLogger', () => ({
  logAccess: jest.fn().mockResolvedValue(undefined),
}));

const models = require('../../models');
const { registrarConsentimiento } = require('../../services/gobernanzaService');
const { sendConstanciaGobernanzaEmail } = require('../../services/emailService');
const ctrl = require('../../controllers/wf03GobernanzaController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

beforeEach(() => jest.clearAllMocks());

describe('wf03GobernanzaController.registrarOnboarding', () => {
  test('responde 503 cuando la constancia no se puede enviar por correo', async () => {
    models.Usuario.findByPk.mockResolvedValue({
      id_usuario: 7,
      id_empresa: 2,
      correo: 'titular@empresa.cr',
      estado: 'ACTIVO',
    });
    registrarConsentimiento.mockResolvedValue({
      registro: {
        id_consentimiento: 21,
        version_terminos: 'v1.0',
        version_privacidad: 'v1.0-Ley8968',
        hash_probatorio_sha256: 'a'.repeat(64),
        fecha_aceptacion: new Date('2026-12-11T12:00:00.000Z'),
      },
      reutilizado: false,
      hash_probatorio_sha256: 'a'.repeat(64),
    });
    sendConstanciaGobernanzaEmail.mockRejectedValue(new Error('Proveedor no configurado'));

    const res = crearRes();
    await ctrl.registrarOnboarding(
      crearReq({
        body: {
          id_usuario: 7,
          acepto_terminos: true,
          acepto_privacidad: true,
        },
      }),
      res
    );

    expect(res.codigo).toBe(503);
    expect(res.cuerpo.error).toMatch(/no se pudo enviar la constancia/i);
    expect(res.cuerpo.notificacion).toBe('fallido');
  });
});
