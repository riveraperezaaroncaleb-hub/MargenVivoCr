'use strict';

jest.mock('../../config/database', () => ({
  transaction: jest.fn((callback) => callback({})),
}));
jest.mock('../../models', () => ({
  Usuario: { scope: jest.fn() },
  ConsentimientoLegal: { findOne: jest.fn(), create: jest.fn() },
  SolicitudEliminacionDatos: { findByPk: jest.fn(), create: jest.fn() },
  BitacoraAuditoriaAcceso: { create: jest.fn() },
  PerfilFacial: { destroy: jest.fn() },
  PasswordResetToken: { destroy: jest.fn() },
}));
jest.mock('../../services/emailService', () => ({
  sendConstanciaGobernanzaEmail: jest.fn(),
}));

const models = require('../../models');
const { sendConstanciaGobernanzaEmail } = require('../../services/emailService');
const gobernanza = require('../../services/gobernanzaService');

const HASH_ORIGINAL = '$2b$10$HASHORIGINALDEPRUEBA0000000000000000000000000000000';

function usuarioActivo(overrides = {}) {
  return {
    id_usuario: 7,
    id_empresa: 1,
    estado: 'ACTIVO',
    nombre_completo: 'Ana Rojas',
    correo: 'ana@empresa.cr',
    identificacion: '101110111',
    password_hash: HASH_ORIGINAL,
    update: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function solicitudPendiente(overrides = {}) {
  return {
    id_solicitud: 42,
    id_usuario: 7,
    update: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  models.PerfilFacial.destroy.mockResolvedValue(2);
  models.PasswordResetToken.destroy.mockResolvedValue(1);
  models.SolicitudEliminacionDatos.create.mockResolvedValue({ id_solicitud: 50 });
  models.BitacoraAuditoriaAcceso.create.mockResolvedValue({});
});

describe('anonimizarUsuario: anonimización real', () => {
  test('reemplaza nombre, correo, identificación y departamento, y marca el estado ANONIMIZADO', async () => {
    const usuario = usuarioActivo({ departamento_area: 'Contabilidad' });
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuario) });

    await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja voluntaria' });

    const cambios = usuario.update.mock.calls[0][0];
    expect(cambios.estado).toBe('ANONIMIZADO');
    expect(cambios.nombre_completo).not.toContain('Ana Rojas');
    expect(cambios.correo).not.toContain('ana@empresa.cr');
    expect(cambios.correo).toMatch(/@anonimizado\.local$/);
    expect(cambios.identificacion).not.toBe('101110111');
    expect(cambios.departamento_area).toBeNull();
  });

  test('invalida la contraseña con un hash distinto y aleatorio, y limpia el último acceso', async () => {
    const usuario = usuarioActivo();
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuario) });

    await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja voluntaria' });

    const cambios = usuario.update.mock.calls[0][0];
    expect(cambios.password_hash).toMatch(/^\$2[aby]\$10\$/);
    expect(cambios.password_hash).not.toBe(HASH_ORIGINAL);
    expect(cambios.ultimo_acceso).toBeNull();
  });

  test('elimina TODOS los perfiles faciales y los tokens de recuperación del usuario', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });

    await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja voluntaria' });

    expect(models.PerfilFacial.destroy).toHaveBeenCalledWith(expect.objectContaining({ where: { id_usuario: 7 } }));
    expect(models.PasswordResetToken.destroy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id_usuario: 7 } })
    );
  });

  test('devuelve el correo ORIGINAL para poder enviar la constancia', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });

    const resultado = await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja voluntaria' });

    expect(resultado.correo).toBe('ana@empresa.cr');
    expect(resultado.perfiles_faciales_eliminados).toBe(2);
  });
});

describe('anonimizarUsuario: solicitud y bitácora', () => {
  test('sin id_solicitud crea una solicitud COMPLETADA con retención legal justificada', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });

    await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja voluntaria' });

    expect(models.SolicitudEliminacionDatos.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id_usuario: 7,
        estado: 'COMPLETADA',
        datos_anonimizados: true,
        retencion_legal_contable: gobernanza.RETENCION_LEGAL,
      }),
      expect.anything()
    );
  });

  test('con id_solicitud actualiza la existente en lugar de duplicarla', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });
    const existente = solicitudPendiente();
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(existente);

    const resultado = await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'x', id_solicitud: 42 });

    expect(models.SolicitudEliminacionDatos.create).not.toHaveBeenCalled();
    expect(existente.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'COMPLETADA', datos_anonimizados: true }),
      expect.anything()
    );
    expect(resultado.solicitud).toBe(existente);
  });

  test('rechaza una solicitud que pertenece a otro usuario y lanza SOLICITUD_NO_CORRESPONDE', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });
    models.SolicitudEliminacionDatos.findByPk.mockResolvedValue(solicitudPendiente({ id_usuario: 99 }));

    await expect(
      gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'x', id_solicitud: 42 })
    ).rejects.toMatchObject({ code: 'SOLICITUD_NO_CORRESPONDE' });
  });

  test('no vuelve a anonimizar a un usuario ya anonimizado', async () => {
    models.Usuario.scope.mockReturnValue({
      findByPk: jest.fn().mockResolvedValue(usuarioActivo({ estado: 'ANONIMIZADO' })),
    });

    await expect(gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'x' })).rejects.toMatchObject({
      code: 'YA_ANONIMIZADO',
    });
    expect(models.PerfilFacial.destroy).not.toHaveBeenCalled();
  });

  test('la bitácora registra qué se eliminó y qué se conservó con su justificación', async () => {
    models.Usuario.scope.mockReturnValue({ findByPk: jest.fn().mockResolvedValue(usuarioActivo()) });

    await gobernanza.anonimizarUsuario({ id_usuario: 7, motivo: 'Baja', verificado_por: 'PASSWORD' });

    const bitacora = models.BitacoraAuditoriaAcceso.create.mock.calls[0][0];
    expect(bitacora.tipo_evento).toBe('LEY_8968_SOLICITUD_BAJA_ANONIMIZACION');
    expect(bitacora.detalle_cambio.verificado_por).toBe('PASSWORD');
    expect(bitacora.detalle_cambio.datos_eliminados).toEqual(expect.arrayContaining(['correo', 'perfiles_faciales']));
    expect(bitacora.detalle_cambio.perfiles_faciales_eliminados).toBe(2);
    expect(bitacora.detalle_cambio.datos_conservados.map((d) => d.categoria)).toEqual(
      expect.arrayContaining(['consentimientos_legales', 'registros_contables_fiscales', 'bitacora_auditoria'])
    );
    bitacora.detalle_cambio.datos_conservados.forEach((d) => {
      expect(d.base.length).toBeGreaterThan(10);
    });
  });
});

describe('notificarConstanciaBaja', () => {
  test('envía la constancia al correo indicado y devuelve el proveedor', async () => {
    sendConstanciaGobernanzaEmail.mockResolvedValue({ proveedor: 'resend' });

    const resultado = await gobernanza.notificarConstanciaBaja({ correo: 'ana@empresa.cr', id_solicitud: 42 });

    expect(resultado).toEqual({ proveedor: 'resend' });
    expect(sendConstanciaGobernanzaEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'ana@empresa.cr', tipo: 'BAJA', idReferencia: 42 })
    );
  });

  test('con correo inválido omite el envío sin llamar al proveedor', async () => {
    const resultado = await gobernanza.notificarConstanciaBaja({ correo: 'no-es-correo', id_solicitud: 42 });

    expect(resultado).toEqual({ proveedor: 'omitido' });
    expect(sendConstanciaGobernanzaEmail).not.toHaveBeenCalled();
  });

  test('si el proveedor de correo falla NO lanza error: reporta "fallido" para reenviar', async () => {
    sendConstanciaGobernanzaEmail.mockRejectedValue(new Error('EMAIL_SEND_FAILED'));

    const resultado = await gobernanza.notificarConstanciaBaja({ correo: 'ana@empresa.cr', id_solicitud: 42 });

    expect(resultado).toEqual({ proveedor: 'fallido' });
  });
});
