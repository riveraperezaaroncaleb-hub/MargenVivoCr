'use strict';

/**
 * C5 (HU-18): GET /api/perfil/exportar devuelve solo los datos propios, sin password_hash ni tokens.
 * El mock devuelve el usuario completo (con secretos) para demostrar que el controlador los filtra.
 */

jest.mock('../../models', () => ({
  Usuario: { findByPk: jest.fn() },
  Rol: {},
  ConsentimientoLegal: { findAll: jest.fn() },
  SolicitudEliminacionDatos: { findAll: jest.fn() },
}));

const models = require('../../models');
const perfilCtrl = require('../../controllers/perfilController');
const { crearReq, crearRes } = require('../helpers/mockHttp');

const HASH_SECRETO = '$2b$10$HASHSECRETOdeprueba000000000000000000000000000000';
const TOKEN_VERSION = 987654;
const CORREO_HASH = 'a'.repeat(64);

const usuario = {
  id_usuario: 7,
  id_empresa: 1,
  nombre_completo: 'Ana Prueba',
  correo: 'ana@empresa.cr',
  identificacion: '1-1234-0567',
  departamento_area: 'Finanzas',
  estado: 'ACTIVO',
  ultimo_acceso: null,
  creado_en: new Date('2026-01-01T00:00:00Z'),
  password_hash: HASH_SECRETO,
  token_version: TOKEN_VERSION,
  correo_hash: CORREO_HASH,
  toJSON() {
    return {
      id_usuario: this.id_usuario,
      id_empresa: this.id_empresa,
      nombre_completo: this.nombre_completo,
      correo: this.correo,
      identificacion: this.identificacion,
      departamento_area: this.departamento_area,
      estado: this.estado,
      ultimo_acceso: this.ultimo_acceso,
      creado_en: this.creado_en,
      password_hash: this.password_hash,
      token_version: this.token_version,
      correo_hash: this.correo_hash,
      roles: [{ nombre_rol: 'Colaborador' }],
    };
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  models.Usuario.findByPk.mockResolvedValue(usuario);
  models.ConsentimientoLegal.findAll.mockResolvedValue([
    { id_consentimiento: 1, version_terminos: 'v1', acepto_terminos: true, acepto_privacidad: true },
  ]);
  models.SolicitudEliminacionDatos.findAll.mockResolvedValue([
    { id_solicitud: 2, motivo: 'Quiero revisar mis datos', estado: 'PENDIENTE', datos_anonimizados: false },
  ]);
});

describe('GET /api/perfil/exportar', () => {
  test('el JSON no contiene password_hash, token_version ni correo_hash', async () => {
    const res = crearRes();
    await perfilCtrl.exportarMisDatos(crearReq({ user: { id_usuario: 7, id_empresa: 1 } }), res);

    expect(res.codigo).toBe(200);
    const texto = JSON.stringify(res.cuerpo);
    expect(texto).not.toMatch(/password_hash/);
    expect(texto).not.toMatch(/token_version/);
    expect(texto).not.toMatch(/correo_hash/);
    expect(texto).not.toContain(HASH_SECRETO);
    expect(texto).not.toContain(String(TOKEN_VERSION));
    expect(texto).not.toContain(CORREO_HASH);
  });

  test('incluye perfil, consentimientos y solicitudes del propio usuario', async () => {
    const res = crearRes();
    await perfilCtrl.exportarMisDatos(crearReq({ user: { id_usuario: 7, id_empresa: 1 } }), res);

    expect(res.cuerpo.perfil).toMatchObject({ id_usuario: 7, correo: 'ana@empresa.cr', roles: ['Colaborador'] });
    expect(res.cuerpo.consentimientos).toHaveLength(1);
    expect(res.cuerpo.solicitudes_eliminacion).toHaveLength(1);
  });

  test('busca por el id del token, no por datos que pueda enviar el cliente', async () => {
    const res = crearRes();
    await perfilCtrl.exportarMisDatos(
      crearReq({ user: { id_usuario: 7, id_empresa: 1 }, query: { id_usuario: '99' }, params: { id: '99' } }),
      res
    );

    expect(models.Usuario.findByPk).toHaveBeenCalledWith(7, expect.any(Object));
    expect(models.ConsentimientoLegal.findAll.mock.calls[0][0].where).toEqual({ id_usuario: 7 });
    expect(models.SolicitudEliminacionDatos.findAll.mock.calls[0][0].where).toEqual({ id_usuario: 7 });
  });

  test('un usuario inexistente responde 404', async () => {
    models.Usuario.findByPk.mockResolvedValue(null);
    const res = crearRes();
    await perfilCtrl.exportarMisDatos(crearReq({ user: { id_usuario: 7, id_empresa: 1 } }), res);

    expect(res.codigo).toBe(404);
  });
});
