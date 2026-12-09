'use strict';

jest.mock('../models', () => {
  const t = { LOCK: { UPDATE: 'UPDATE' }, commit: jest.fn(), rollback: jest.fn() };
  return {
    sequelize: { transaction: jest.fn(() => Promise.resolve(t)) },
    ItemCatalogo: { findOne: jest.fn() },
    MovimientoInventario: { create: jest.fn() },
    AlertaAnomalia: { create: jest.fn() },
    __t: t,
  };
});

const { sequelize, ItemCatalogo, MovimientoInventario, AlertaAnomalia, __t } = require('../models');
const ctrl = require('../controllers/catalogoController');

function crearRes() {
  const res = {};
  res.status = (codigo) => { res.codigo = codigo; return res; };
  res.json = (cuerpo) => { res.cuerpo = cuerpo; return res; };
  return res;
}

beforeEach(() => {
  jest.clearAllMocks();
  __t.commit.mockClear();
  __t.rollback.mockClear();
  sequelize.transaction.mockResolvedValue(__t);
});

test('POST ajuste devuelve 400 si falta motivo', async () => {
  const req = {
    body: { id_item: 1, cantidad_nueva: 5, motivo: '   ' },
    user: { id_usuario: 10, id_empresa: 1 },
  };
  const res = crearRes();

  await ctrl.crearAjuste(req, res);

  expect(res.codigo).toBe(400);
  expect(res.cuerpo.error).toMatch(/motivo/i);
  expect(__t.rollback).toHaveBeenCalled();
  expect(MovimientoInventario.create).not.toHaveBeenCalled();
});

test('POST ajuste guarda stock anterior y nuevo en movimientos_inventario', async () => {
  const item = {
    id_item: 7,
    nombre: 'Cable HDMI',
    stock_actual: 10,
    stock_minimo: 2,
    costo_promedio_ponderado: 1500,
    dias_cobertura_estimados: 30,
    update: jest.fn().mockResolvedValue(true),
  };
  ItemCatalogo.findOne.mockResolvedValue(item);
  MovimientoInventario.create.mockResolvedValue({ id_movimiento: 99 });

  const req = {
    body: { id_item: 7, cantidad_nueva: 13, motivo: 'Conteo fisico' },
    user: { id_usuario: 10, id_empresa: 1 },
  };
  const res = crearRes();

  await ctrl.crearAjuste(req, res);

  expect(res.codigo).toBe(201);
  expect(item.update).toHaveBeenCalledWith(
    expect.objectContaining({ stock_actual: 13 }),
    expect.objectContaining({ transaction: __t })
  );
  expect(MovimientoInventario.create).toHaveBeenCalledWith(
    expect.objectContaining({
      id_item: 7,
      id_usuario_responsable: 10,
      tipo_movimiento: 'AJUSTE',
      stock_anterior: 10,
      stock_resultante: 13,
    }),
    expect.objectContaining({ transaction: __t })
  );
  expect(__t.commit).toHaveBeenCalled();
  expect(AlertaAnomalia.create).not.toHaveBeenCalled();
});
