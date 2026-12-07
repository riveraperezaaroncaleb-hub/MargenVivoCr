'use strict';

jest.mock('../../models', () => ({
  sequelize: {},
  Venta: { findAll: jest.fn(), count: jest.fn() },
  DetalleVenta: {},
  Tercero: { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() },
  ItemCatalogo: { findAll: jest.fn(), findOne: jest.fn(), count: jest.fn(), create: jest.fn() },
  TurnoCaja: { findOne: jest.fn() },
  CompraProveedor: { findAll: jest.fn(), count: jest.fn() },
  DetalleCompra: {},
  GastoOperativo: { findAll: jest.fn(), create: jest.fn(), count: jest.fn() },
  CategoriaOperativa: { findAll: jest.fn(), findOne: jest.fn(), count: jest.fn(), create: jest.fn() },
  MovimientoInventario: { findAll: jest.fn(), count: jest.fn() },
  AlertaAnomalia: { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() },
}));

jest.mock('../../services/financeEngineService', () => ({
  procesarVenta: jest.fn(),
  procesarCompra: jest.fn(),
  evaluarAlertaGasto: jest.fn(),
}));

jest.mock('../../services/haciendaService', () => ({
  consultarContribuyente: jest.fn(),
}));

jest.mock('../../services/agenteIaService', () => ({
  listarAgentes: jest.fn(),
  listarBitacora: jest.fn(),
  ejecutarAgente: jest.fn(),
}));

const models = require('../../models');
const finance = require('../../services/financeEngineService');
const agenteIaService = require('../../services/agenteIaService');
const ventaCtrl = require('../../controllers/ventaController');
const compraCtrl = require('../../controllers/compraController');
const gastoCtrl = require('../../controllers/gastoController');
const terceroCtrl = require('../../controllers/terceroController');
const catalogoCtrl = require('../../controllers/catalogoController');
const alertaCtrl = require('../../controllers/alertaController');
const agenteIaCtrl = require('../../controllers/agenteIaController');
const { crearReq, crearRes } = require('../helpers/mockHttp');

const EMPRESA_TOKEN = 5;
const usuario = { id_usuario: 7, id_empresa: EMPRESA_TOKEN, roles: ['Colaborador'] };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('IDOR: los listados usan la empresa del token, no la del cliente', () => {
  test('ventas lista solo la empresa del token', async () => {
    models.Venta.findAll.mockResolvedValue([]);
    await ventaCtrl.listar(crearReq({ user: usuario, query: { id_empresa: '99' } }), crearRes());

    const args = models.Venta.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[1].include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
  });

  test('compras lista solo la empresa del token', async () => {
    models.CompraProveedor.findAll.mockResolvedValue([]);
    await compraCtrl.listar(crearReq({ user: usuario, query: { id_empresa: '99' } }), crearRes());

    const args = models.CompraProveedor.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[1].include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
  });

  test('gastos lista solo la empresa del token', async () => {
    models.GastoOperativo.findAll.mockResolvedValue([]);
    await gastoCtrl.listar(crearReq({ user: usuario, query: { id_empresa: '99' } }), crearRes());

    const args = models.GastoOperativo.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[1].where).toEqual({ id_empresa: EMPRESA_TOKEN });
  });

  test('terceros lista solo la empresa del token e ignora id_empresa de la URL', async () => {
    models.Tercero.findAll.mockResolvedValue([]);
    await terceroCtrl.listar(
      crearReq({ user: usuario, query: { tipo_tercero: 'CLIENTE', id_empresa: '99' } }),
      crearRes()
    );

    expect(models.Tercero.findAll.mock.calls[0][0].where).toEqual({
      id_empresa: EMPRESA_TOKEN,
      tipo_tercero: 'CLIENTE',
    });
  });

  test('catálogo lista ítems y categorías solo de la empresa del token', async () => {
    models.ItemCatalogo.findAll.mockResolvedValue([]);
    await catalogoCtrl.listarItems(crearReq({ user: usuario, query: { id_empresa: '99' } }), crearRes());

    const args = models.ItemCatalogo.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: EMPRESA_TOKEN });
    expect(args.include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
  });

  test('movimientos de inventario se filtran por la empresa dueña del ítem', async () => {
    models.MovimientoInventario.findAll.mockResolvedValue([]);
    await catalogoCtrl.listarMovimientos(crearReq({ user: usuario }), crearRes());

    expect(models.MovimientoInventario.findAll.mock.calls[0][0].include[0].where).toEqual({
      id_empresa: EMPRESA_TOKEN,
    });
  });

  test('alertas lista solo la empresa del token e ignora id_empresa de la URL', async () => {
    models.AlertaAnomalia.findAll.mockResolvedValue([]);
    await alertaCtrl.listar(
      crearReq({ user: usuario, query: { estado: 'ABIERTA', id_empresa: '99' } }),
      crearRes()
    );

    const args = models.AlertaAnomalia.findAll.mock.calls[0][0];
    expect(args.where).toEqual({ id_empresa: EMPRESA_TOKEN, estado: 'ABIERTA' });
    expect(args.include[0].where).toEqual({ id_empresa: EMPRESA_TOKEN });
  });

  test('la bitácora de agentes IA usa la empresa del token', async () => {
    agenteIaService.listarBitacora.mockResolvedValue([]);
    await agenteIaCtrl.bitacora(
      crearReq({ user: usuario, query: { id_empresa: '99', limite: '10' } }),
      crearRes()
    );

    expect(agenteIaService.listarBitacora).toHaveBeenCalledWith({
      id_empresa: EMPRESA_TOKEN,
      limite: '10',
    });
  });
});

describe('IDOR: operaciones por id no alcanzan registros de otra empresa', () => {
  test('venta con cliente de otra empresa responde 404 y no procesa la venta', async () => {
    models.Tercero.findOne.mockResolvedValue(null);
    const res = crearRes();

    await ventaCtrl.crear(
      crearReq({
        user: usuario,
        body: { id_cliente: 55, id_empresa: 99, lineas: [{ id_item: 1, cantidad: 1 }] },
      }),
      res
    );

    expect(res.codigo).toBe(404);
    expect(models.Tercero.findOne).toHaveBeenCalledWith({
      where: { id_tercero: 55, id_empresa: EMPRESA_TOKEN },
    });
    expect(finance.procesarVenta).not.toHaveBeenCalled();
  });

  test('compra con proveedor de otra empresa responde 404 y no procesa la compra', async () => {
    models.Tercero.findOne.mockResolvedValue(null);
    const res = crearRes();

    await compraCtrl.crear(
      crearReq({
        user: usuario,
        body: {
          id_proveedor: 55,
          numero_factura: 'F-1',
          id_empresa: 99,
          lineas: [{ id_item: 1, cantidad: 1, costo_unitario: 100 }],
        },
      }),
      res
    );

    expect(res.codigo).toBe(404);
    expect(models.Tercero.findOne).toHaveBeenCalledWith({
      where: { id_tercero: 55, id_empresa: EMPRESA_TOKEN },
    });
    expect(finance.procesarCompra).not.toHaveBeenCalled();
  });

  test('gasto con categoría de otra empresa responde 404 y no crea el gasto', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue(null);
    const res = crearRes();

    await gastoCtrl.crear(
      crearReq({
        user: usuario,
        body: { id_categoria: 33, descripcion: 'Luz', monto: 1000, fecha_gasto: '2026-12-01', id_empresa: 99 },
      }),
      res
    );

    expect(res.codigo).toBe(404);
    expect(models.CategoriaOperativa.findOne).toHaveBeenCalledWith({
      where: { id_categoria: 33, id_empresa: EMPRESA_TOKEN },
    });
    expect(models.GastoOperativo.create).not.toHaveBeenCalled();
  });

  test('tercero de otra empresa no se actualiza ni se elimina', async () => {
    models.Tercero.findOne.mockResolvedValue(null);
    const resActualizar = crearRes();
    const resEliminar = crearRes();

    await terceroCtrl.actualizar(crearReq({ user: usuario, params: { id: '55' }, body: { nombre_legal: 'X' } }), resActualizar);
    await terceroCtrl.eliminar(crearReq({ user: usuario, params: { id: '55' } }), resEliminar);

    expect(resActualizar.codigo).toBe(404);
    expect(resEliminar.codigo).toBe(404);
    expect(models.Tercero.findOne).toHaveBeenNthCalledWith(1, {
      where: { id_tercero: '55', id_empresa: EMPRESA_TOKEN },
    });
    expect(models.Tercero.findOne).toHaveBeenNthCalledWith(2, {
      where: { id_tercero: '55', id_empresa: EMPRESA_TOKEN },
    });
  });

  test('categoría de catálogo de otra empresa no se actualiza ni se elimina', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue(null);
    const resActualizar = crearRes();
    const resEliminar = crearRes();

    await catalogoCtrl.actualizarCategoria(
      crearReq({ user: usuario, params: { id: '33' }, body: { nombre: 'X' } }),
      resActualizar
    );
    await catalogoCtrl.eliminarCategoria(crearReq({ user: usuario, params: { id: '33' } }), resEliminar);

    expect(resActualizar.codigo).toBe(404);
    expect(resEliminar.codigo).toBe(404);
    expect(models.CategoriaOperativa.findOne).toHaveBeenNthCalledWith(1, {
      where: { id_categoria: '33', id_empresa: EMPRESA_TOKEN },
    });
    expect(models.CategoriaOperativa.findOne).toHaveBeenNthCalledWith(2, {
      where: { id_categoria: '33', id_empresa: EMPRESA_TOKEN },
    });
  });

  test('ítem de catálogo de otra empresa no se crea, actualiza ni elimina', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue(null);
    models.ItemCatalogo.findOne.mockResolvedValue(null);
    const resCrear = crearRes();
    const resActualizar = crearRes();
    const resEliminar = crearRes();

    await catalogoCtrl.crearItem(
      crearReq({ user: usuario, body: { id_categoria: 33, sku: 'X', codigo_cabys: '1', nombre: 'X' } }),
      resCrear
    );
    await catalogoCtrl.actualizarItem(
      crearReq({ user: usuario, params: { id: '44' }, body: { nombre: 'X' } }),
      resActualizar
    );
    await catalogoCtrl.eliminarItem(crearReq({ user: usuario, params: { id: '44' } }), resEliminar);

    expect(resCrear.codigo).toBe(404);
    expect(resActualizar.codigo).toBe(404);
    expect(resEliminar.codigo).toBe(404);
    expect(models.ItemCatalogo.findOne).toHaveBeenNthCalledWith(1, {
      where: { id_item: '44', id_empresa: EMPRESA_TOKEN },
    });
    expect(models.ItemCatalogo.findOne).toHaveBeenNthCalledWith(2, {
      where: { id_item: '44', id_empresa: EMPRESA_TOKEN },
    });
  });

  test('alerta de otra empresa no se puede resolver', async () => {
    models.AlertaAnomalia.findOne.mockResolvedValue(null);
    const res = crearRes();

    await alertaCtrl.resolver(
      crearReq({ user: usuario, params: { id: '22' }, body: { justificacion_cierre: 'Revisada' } }),
      res
    );

    expect(res.codigo).toBe(404);
    expect(models.AlertaAnomalia.findOne).toHaveBeenCalledWith({
      where: { id_alerta: '22', id_empresa: EMPRESA_TOKEN },
    });
  });

  test('la ejecución de agentes IA recibe siempre la empresa del token', async () => {
    agenteIaService.ejecutarAgente.mockResolvedValue({ estado_ejecucion: 'EXITOSA' });
    const res = crearRes();

    await agenteIaCtrl.ejecutar(
      crearReq({
        user: { ...usuario, roles: ['Administrador'] },
        params: { numero: '8' },
        body: { id_empresa: 99, contexto: { consulta: 'x' } },
      }),
      res
    );

    expect(res.codigo).toBe(200);
    expect(agenteIaService.ejecutarAgente).toHaveBeenCalledWith(
      expect.objectContaining({
        numero: 8,
        id_empresa: EMPRESA_TOKEN,
        id_usuario: usuario.id_usuario,
      })
    );
  });
});
