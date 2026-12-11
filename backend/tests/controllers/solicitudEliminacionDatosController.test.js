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
const { logAccess } = require('../../utils/auditLogger');
const { anonimizarUsuario, notificarConstanciaBaja } = require('../../services/gobernanzaService');
const ctrl = require('../../controllers/solicitudEliminacionDatosController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const admin = { id_usuario: 1, id_empresa: 1, roles: ['Administrador'] };
const colaborador = { id_usuario: 7, id_empresa: 1, roles: ['Colaborador'] };

const solicitudDe = (idUsuario, idEmpresa) => ({
  id_solicitud: 11,
  id_usuario: idUsuario,
  usuario: { id_usuario: idUsuario, id_empresa: idEmpresa },
  update: jest.fn().mockResolvedValue(undefined),
});

beforeEach(() => jest.clearAllMocks());

describe('solicitudEliminacionDatosController.getAll', () => {
  test('el Administrador también queda limitado a su empresa (sin bypass)', async () => {
    models.SolicitudEliminacionDatos.findAll.mockResolvedValue([]);
    const res = crearRes();

    await ctrl.getAll(crearReq({ user: admin }), res);

    expect(res.codigo).toBe(200);
    const args = models.SolicitudEliminacionDatos.findAll.mock.calls[0][0];
    expect(args.include[0].where).toEqual({ id_empresa: 1 });
  });

  test('filtra por estado cuando se indica en la consulta', async () => {
    models.SolicitudEliminacionDatos.findAll.mockResolvedValue([]);
    await ctrl.getAll(crearReq({ user: admin, query: { estado: 'PENDIENTE' } }), crearRes());
    expect(models.SolicitudEliminacionDatos.findAll.mock.calls[0][0].where).toEqual({ estado: 'PENDIENTE' });
  });
});

describe('solicitudEliminacionDatosController.getById', () => {
  test('404 si la solicitud no existe', async () => {
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(null);
    const res = crearRes();
    await ctrl.getById(crearReq({ user: admin, params: { id: 99 } }), res);
    expect(res.codigo).toBe(404);
  });

  test('403 al Administrador con una solicitud de otra empresa', async () => {
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitudDe(9, 2));
    const res = crearRes();
    await ctrl.getById(crearReq({ user: admin, params: { id: 11 } }), res);
    expect(res.codigo).toBe(403);
  });

  test('el Colaborador ve su propia solicitud dentro de su empresa', async () => {
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitudDe(7, 1));
    const res = crearRes();
    await ctrl.getById(crearReq({ user: colaborador, params: { id: 11 } }), res);
    expect(res.codigo).toBe(200);
  });

  test('el Colaborador no ve la solicitud de otro usuario de su empresa', async () => {
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitudDe(8, 1));
    const res = crearRes();
    await ctrl.getById(crearReq({ user: colaborador, params: { id: 11 } }), res);
    expect(res.codigo).toBe(403);
  });
});

describe('solicitudEliminacionDatosController.create', () => {
  test('rechaza motivos de menos de 10 caracteres', async () => {
    const res = crearRes();
    await ctrl.create(crearReq({ user: colaborador, body: { motivo: 'corto' } }), res);
    expect(res.codigo).toBe(400);
    expect(models.SolicitudEliminacionDatos.create).not.toHaveBeenCalled();
  });

  test('crea la solicitud PENDIENTE y registra la bitácora', async () => {
    models.Usuario.findByPk.mockResolvedValue({ id_usuario: 7, id_empresa: 1 });
    models.SolicitudEliminacionDatos.create.mockResolvedValue({ id_solicitud: 11 });
    const res = crearRes();

    await ctrl.create(crearReq({ user: colaborador, body: { motivo: 'Quiero borrar mis datos' } }), res);

    expect(res.codigo).toBe(201);
    expect(models.SolicitudEliminacionDatos.create).toHaveBeenCalledWith(
      expect.objectContaining({ id_usuario: 7, estado: 'PENDIENTE', datos_anonimizados: false })
    );
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'SOLICITUD_ELIMINACION_CREADA' }));
  });
});

describe('solicitudEliminacionDatosController.resolve', () => {
  test('403 y sin actualizar cuando el Administrador resuelve una solicitud de otra empresa', async () => {
    const solicitud = solicitudDe(9, 2);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    const res = crearRes();

    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA' } }), res);

    expect(res.codigo).toBe(403);
    expect(solicitud.update).not.toHaveBeenCalled();
    expect(logAccess).not.toHaveBeenCalled();
  });

  test('400 con un estado inválido', async () => {
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitudDe(9, 1));
    const res = crearRes();
    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'BORRADO' } }), res);
    expect(res.codigo).toBe(400);
  });

  test('COMPLETADA ejecuta la anonimización real y envía la constancia al correo original', async () => {
    const solicitud = { ...solicitudDe(9, 1), motivo: 'Quiero borrar mis datos', usuario: { id_empresa: 1, estado: 'ACTIVO' } };
    solicitud.reload = jest.fn().mockResolvedValue(undefined);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    anonimizarUsuario.mockResolvedValue({ correo: 'titular@empresa.cr', solicitud });
    notificarConstanciaBaja.mockResolvedValue({ proveedor: 'resend' });
    const res = crearRes();

    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA' } }), res);

    expect(res.codigo).toBe(200);
    expect(anonimizarUsuario).toHaveBeenCalledWith(
      expect.objectContaining({
        id_usuario: 9,
        id_solicitud: 11,
        verificado_por: 'ADMIN_1',
      })
    );
    expect(notificarConstanciaBaja).toHaveBeenCalledWith({ correo: 'titular@empresa.cr', id_solicitud: 11 });
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'SOLICITUD_ELIMINACION_RESUELTA' }));
  });

  test('responde 503 cuando el envío de la constancia de baja falla', async () => {
    const solicitud = { ...solicitudDe(9, 1), motivo: 'Quiero borrar mis datos', usuario: { id_empresa: 1, estado: 'ACTIVO' } };
    solicitud.reload = jest.fn().mockResolvedValue(undefined);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    anonimizarUsuario.mockResolvedValue({ correo: 'titular@empresa.cr', solicitud });
    notificarConstanciaBaja.mockResolvedValue({ proveedor: 'fallido' });
    const res = crearRes();

    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA' } }), res);

    expect(res.codigo).toBe(503);
    expect(res.cuerpo.error).toMatch(/no se pudo enviar la constancia/i);
    expect(res.cuerpo.notificacion).toBe('fallido');
    expect(logAccess).toHaveBeenCalledWith(expect.objectContaining({ tipo_evento: 'SOLICITUD_ELIMINACION_RESUELTA' }));
  });

  test('COMPLETADA ignora el flag datos_anonimizados=false del cuerpo: igual anonimiza', async () => {
    const solicitud = { ...solicitudDe(9, 1), motivo: 'Quiero borrar mis datos', usuario: { id_empresa: 1, estado: 'ACTIVO' } };
    solicitud.reload = jest.fn().mockResolvedValue(undefined);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    anonimizarUsuario.mockResolvedValue({ correo: 'titular@empresa.cr', solicitud });
    notificarConstanciaBaja.mockResolvedValue({ proveedor: 'resend' });

    await ctrl.resolve(
      crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA', datos_anonimizados: false } }),
      crearRes()
    );

    expect(anonimizarUsuario).toHaveBeenCalledTimes(1);
  });

  test('RECHAZADA solo cambia el estado y NUNCA anonimiza', async () => {
    const solicitud = { ...solicitudDe(9, 1), usuario: { id_empresa: 1, estado: 'ACTIVO' } };
    solicitud.reload = jest.fn().mockResolvedValue(undefined);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);
    const res = crearRes();

    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'RECHAZADA' } }), res);

    expect(res.codigo).toBe(200);
    expect(anonimizarUsuario).not.toHaveBeenCalled();
    expect(notificarConstanciaBaja).not.toHaveBeenCalled();
    expect(solicitud.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'RECHAZADA', datos_anonimizados: false, fecha_resolucion: expect.any(Date) })
    );
  });

  test('COMPLETADA sobre un usuario ya anonimizado no repite la anonimización', async () => {
    const solicitud = { ...solicitudDe(9, 1), usuario: { id_empresa: 1, estado: 'ANONIMIZADO' } };
    solicitud.reload = jest.fn().mockResolvedValue(undefined);
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitud);

    await ctrl.resolve(crearReq({ user: admin, params: { id: 11 }, body: { estado: 'COMPLETADA' } }), crearRes());

    expect(anonimizarUsuario).not.toHaveBeenCalled();
    expect(solicitud.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'COMPLETADA', datos_anonimizados: true })
    );
  });
});
