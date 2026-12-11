'use strict';

jest.mock('../../models', () => ({
  Usuario: { findByPk: jest.fn() },
  SolicitudEliminacionDatos: { findAll: jest.fn(), findByPk: jest.fn(), create: jest.fn() },
}));
jest.mock('../../utils/auditLogger', () => ({ logAccess: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../services/gobernanzaService', () => ({
  anonimizarUsuario: jest.fn(),
  notificarConstanciaBaja: jest.fn(),
}));

const models = require('../../models');
const { anonimizarUsuario, notificarConstanciaBaja } = require('../../services/gobernanzaService');
const ctrl = require('../../controllers/solicitudEliminacionDatosController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const admin = { id_usuario: 1, id_empresa: 1, roles: ['Administrador'] };

beforeEach(() => jest.clearAllMocks());

describe('solicitudEliminacionDatosController.resolve (baja)', () => {
  test('si la notificación de la baja falla responde 503 con mensaje claro, no 200', async () => {
    const solicitud = {
      id_solicitud: 11,
      id_usuario: 9,
      motivo: 'Quiero borrar mis datos',
      usuario: { id_empresa: 1, estado: 'ACTIVO' },
      update: jest.fn().mockResolvedValue(undefined),
      reload: jest.fn().mockResolvedValue(undefined),
    };
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    anonimizarUsuario.mockResolvedValue({ correo: 'titular@empresa.cr', solicitud });
    notificarConstanciaBaja.mockResolvedValue({ proveedor: 'fallido' });
    const res = crearRes();

    await ctrl.resolve(
      crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA' } }),
      res
    );

    expect(res.codigo).toBe(503);
    expect(res.codigo).not.toBe(200);
    expect(res.cuerpo.error).toMatch(/no se pudo enviar la constancia/i);
    expect(res.cuerpo.notificacion).toBe('fallido');
  });
});
