'use strict';

/**
 * Anti-IDOR: bitácora y usuarios toman la empresa del token, nunca de la query, el body o la URL.
 * Incluye al Administrador: aunque tenga rol global dentro de su empresa, no ve ni cambia datos de otra.
 */

jest.mock('../../models', () => ({
  sequelize: { transaction: jest.fn() },
  BitacoraAuditoriaAcceso: { findAll: jest.fn(), create: jest.fn() },
  Empresa: { findAll: jest.fn(), findByPk: jest.fn() },
  Usuario: { findAll: jest.fn(), findByPk: jest.fn(), create: jest.fn() },
  Rol: { findAll: jest.fn(), findByPk: jest.fn(), findOne: jest.fn() },
  UsuarioRol: { create: jest.fn() },
  PerfilFacial: { destroy: jest.fn() },
  ConsentimientoLegal: { findAll: jest.fn() },
  SolicitudEliminacionDatos: { findAll: jest.fn() },
}));

const models = require('../../models');
const bitacoraCtrl = require('../../controllers/bitacoraAuditoriaAccesoController');
const usuarioCtrl = require('../../controllers/usuarioController');
const { crearReq, crearRes } = require('../helpers/mockHttp');

const MI_EMPRESA = 5;
const OTRA_EMPRESA = 9;
const admin = { id_usuario: 1, id_empresa: MI_EMPRESA, roles: ['Administrador'] };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('bitácora de accesos: la empresa sale del token', () => {
  test('un Administrador que pide otra empresa por query solo recibe la suya', async () => {
    models.BitacoraAuditoriaAcceso.findAll.mockResolvedValue([]);
    const res = crearRes();

    await bitacoraCtrl.getAll(crearReq({ user: admin, query: { id_empresa: String(OTRA_EMPRESA) } }), res);

    expect(models.BitacoraAuditoriaAcceso.findAll.mock.calls[0][0].where).toEqual({ id_empresa: MI_EMPRESA });
  });

  test('al crear un evento se ignora id_empresa del body', async () => {
    models.BitacoraAuditoriaAcceso.create.mockResolvedValue({ id_bitacora: 1 });
    const res = crearRes();

    await bitacoraCtrl.create(
      crearReq({ user: admin, body: { id_empresa: OTRA_EMPRESA, tipo_evento: 'PRUEBA' } }),
      res
    );

    expect(models.BitacoraAuditoriaAcceso.create.mock.calls[0][0].id_empresa).toBe(MI_EMPRESA);
  });
});

describe('usuarios: un recurso de otra empresa responde 404 aunque el solicitante sea Administrador', () => {
  const usuarioAjeno = { id_usuario: 42, id_empresa: OTRA_EMPRESA, update: jest.fn(), toJSON: () => ({}) };

  test('GET por id de un usuario de otra empresa responde 404 y no devuelve datos', async () => {
    models.Usuario.findByPk.mockResolvedValue(usuarioAjeno);
    const res = crearRes();

    await usuarioCtrl.getById(crearReq({ user: admin, params: { id: '42' } }), res);

    expect(res.codigo).toBe(404);
    expect(res.cuerpo).not.toHaveProperty('correo');
  });

  test('PUT de un usuario de otra empresa no modifica nada, aunque el body pida id_empresa propio o ajeno', async () => {
    usuarioAjeno.update.mockClear();
    models.Usuario.findByPk.mockResolvedValue(usuarioAjeno);
    const res = crearRes();

    await usuarioCtrl.update(
      crearReq({ user: admin, params: { id: '42' }, body: { estado: 'ACTIVO', id_empresa: MI_EMPRESA } }),
      res
    );

    expect(res.codigo).toBe(404);
    expect(usuarioAjeno.update).not.toHaveBeenCalled();
  });

  test('desactivar un usuario de otra empresa responde 404 y no lo cambia', async () => {
    const otro = { id_usuario: 43, id_empresa: OTRA_EMPRESA, update: jest.fn() };
    models.Usuario.findByPk.mockResolvedValue(otro);
    const res = crearRes();

    await usuarioCtrl.remove(crearReq({ user: admin, params: { id: '43' } }), res);

    expect(res.codigo).toBe(404);
    expect(otro.update).not.toHaveBeenCalled();
  });

  test('el listado de usuarios usa solo la empresa del token aunque la query diga otra', async () => {
    models.Usuario.findAll.mockResolvedValue([]);
    const res = crearRes();

    await usuarioCtrl.getAll(crearReq({ user: admin, query: { id_empresa: String(OTRA_EMPRESA) } }), res);

    expect(models.Usuario.findAll.mock.calls[0][0].where).toEqual({ id_empresa: MI_EMPRESA });
  });
});
