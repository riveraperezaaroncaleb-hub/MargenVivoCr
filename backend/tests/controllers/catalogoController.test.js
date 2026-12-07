'use strict';

jest.mock('../../models', () => ({
  ItemCatalogo: { findAll: jest.fn(), create: jest.fn() },
  CategoriaOperativa: { findAll: jest.fn(), create: jest.fn() },
  MovimientoInventario: { findAll: jest.fn() },
}));

const models = require('../../models');
const ctrl = require('../../controllers/catalogoController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

const colaborador = { id_usuario: 7, id_empresa: 5, roles: ['Colaborador'] };

beforeEach(() => jest.clearAllMocks());

describe('catalogoController.listarItems', () => {
  test('filtra ítems y categorías por la empresa del token', async () => {
    models.ItemCatalogo.findAll.mockResolvedValue([{ id_item: 1 }]);
    const res = crearRes();

    await ctrl.listarItems(crearReq({ user: colaborador }), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo).toEqual([{ id_item: 1 }]);
    const args = models.ItemCatalogo.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: 5 });
    expect(args.include[0].where).toEqual({ id_empresa: 5 });
  });

  test('aplica el filtro ?activo=true como booleano', async () => {
    models.ItemCatalogo.findAll.mockResolvedValue([]);
    await ctrl.listarItems(crearReq({ user: colaborador, query: { activo: 'true' } }), crearRes());
    expect(models.ItemCatalogo.findAll.mock.calls[0][0].where.activo).toBe(true);
  });

  test('responde 500 controlado si la BD falla con error no reconocido', async () => {
    models.ItemCatalogo.findAll.mockRejectedValue(new Error('conexión perdida'));
    const res = crearRes();
    await ctrl.listarItems(crearReq({ user: colaborador }), res);
    expect(res.codigo).toBe(500);
  });
});

describe('catalogoController.crearCategoria', () => {
  test('rechaza con 400 cuando falta el nombre', async () => {
    const res = crearRes();
    await ctrl.crearCategoria(crearReq({ user: colaborador, body: { tipo: 'COSTO' } }), res);
    expect(res.codigo).toBe(400);
    expect(models.CategoriaOperativa.create).not.toHaveBeenCalled();
  });

  test('crea la categoría con la empresa del token, ignorando id_empresa del body', async () => {
    models.CategoriaOperativa.create.mockResolvedValue({ id_categoria: 9 });
    const res = crearRes();

    await ctrl.crearCategoria(
      crearReq({ user: colaborador, body: { nombre: 'Luz', tipo: 'COSTO', id_empresa: 99 } }),
      res
    );

    expect(res.codigo).toBe(201);
    expect(models.CategoriaOperativa.create).toHaveBeenCalledWith(
      expect.objectContaining({ id_empresa: 5, nombre: 'Luz', tipo: 'COSTO', umbral_desviacion_pct: 15 })
    );
  });
});
