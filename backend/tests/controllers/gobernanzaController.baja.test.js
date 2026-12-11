'use strict';

jest.mock('../../models', () => ({ Usuario: { scope: jest.fn() } }));
jest.mock('bcrypt', () => ({ compare: jest.fn() }));
jest.mock('../../services/gobernanzaService', () => ({
  anonimizarUsuario: jest.fn(),
  notificarConstanciaBaja: jest.fn(),
  DATOS_CONSERVADOS: [],
}));

const bcrypt = require('bcrypt');
const models = require('../../models');
const { anonimizarUsuario, notificarConstanciaBaja } = require('../../services/gobernanzaService');
const ctrl = require('../../controllers/gobernanzaController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

beforeEach(() => jest.clearAllMocks());

describe('gobernanzaController.solicitudBaja', () => {
  test('responde 503 cuando la constancia de baja no se puede enviar por correo', async () => {
    const usuario = { id_usuario: 3, password_hash: 'hash' };
    models.Usuario.scope.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue(usuario),
    });
    bcrypt.compare.mockResolvedValue(true);
    anonimizarUsuario.mockResolvedValue({
      solicitud: { id_solicitud: 11, estado: 'COMPLETADA', datos_anonimizados: true },
      correo: 'titular@empresa.cr',
      perfiles_faciales_eliminados: 1,
    });
    notificarConstanciaBaja.mockResolvedValue({ proveedor: 'fallido' });

    const res = crearRes();
    await ctrl.solicitudBaja(
      crearReq({ user: { id_usuario: 3 }, body: { password: 'Clave1234', motivo: 'baja' } }),
      res
    );

    expect(res.codigo).toBe(503);
    expect(res.cuerpo.error).toMatch(/no se pudo enviar la constancia/i);
    expect(res.clearCookie).toHaveBeenCalled();
    expect(res.cuerpo.notificacion).toBe('fallido');
  });
});
