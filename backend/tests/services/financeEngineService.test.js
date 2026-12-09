'use strict';

jest.mock('../../config/database', () => ({
  transaction: jest.fn((callback) => callback({ LOCK: { UPDATE: 'UPDATE' } })),
}));

jest.mock('../../models', () => ({
  Empresa: { findByPk: jest.fn() },
  ItemCatalogo: { findOne: jest.fn() },
  MovimientoInventario: { create: jest.fn() },
  CompraProveedor: { create: jest.fn() },
  DetalleCompra: { create: jest.fn(), findOne: jest.fn() },
  Venta: { create: jest.fn() },
  DetalleVenta: { create: jest.fn() },
  CategoriaOperativa: { findOne: jest.fn() },
  GastoOperativo: { sum: jest.fn() },
  AlertaAnomalia: { create: jest.fn() },
  Tercero: { findOne: jest.fn() },
  TurnoCaja: { findOne: jest.fn() },
}));

jest.mock('../../services/bccrService', () => ({
  obtenerTipoCambioHoy: jest.fn(),
}));

const { Op } = require('sequelize');
const models = require('../../models');
const { obtenerTipoCambioHoy } = require('../../services/bccrService');
const {
  procesarCompra,
  procesarVenta,
  evaluarAlertaGasto,
} = require('../../services/financeEngineService');

function crearItem(overrides = {}) {
  return {
    id_item: 1,
    nombre: 'Café',
    tipo_item: 'PRODUCTO',
    stock_actual: 10,
    costo_promedio_ponderado: 1000,
    precio_venta_actual: 2000,
    update: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function crearCompra() {
  return { id_compra: 10, update: jest.fn().mockResolvedValue(undefined) };
}

function crearVenta() {
  return { id_venta: 20, update: jest.fn().mockResolvedValue(undefined) };
}

beforeEach(() => {
  jest.clearAllMocks();
  models.Empresa.findByPk.mockResolvedValue({ umbral_alerta_margen: 20 });
  models.Tercero.findOne.mockResolvedValue({ id_tercero: 3 });
  models.TurnoCaja.findOne.mockResolvedValue({ id_turno: 4 });
  models.CompraProveedor.create.mockResolvedValue(crearCompra());
  models.Venta.create.mockResolvedValue(crearVenta());
  models.DetalleCompra.create.mockResolvedValue({});
  models.DetalleCompra.findOne.mockResolvedValue(null);
  models.DetalleVenta.create.mockResolvedValue({});
  models.MovimientoInventario.create.mockResolvedValue({});
  models.AlertaAnomalia.create.mockResolvedValue({});
  models.GastoOperativo.sum.mockResolvedValue(0);
});

describe('procesarCompra', () => {
  test('rechaza si la empresa no existe', async () => {
    models.Empresa.findByPk.mockResolvedValue(null);
    await expect(procesarCompra({ id_empresa: 1, id_proveedor: 3, numero_factura: 'F-1' })).rejects.toThrow(
      'Empresa no encontrada'
    );
  });

  test('rechaza proveedor de otra empresa', async () => {
    models.Tercero.findOne.mockResolvedValue(null);
    await expect(
      procesarCompra({ id_empresa: 1, id_proveedor: 99, numero_factura: 'F-1' })
    ).rejects.toThrow('Proveedor no encontrado');
    expect(models.Tercero.findOne).toHaveBeenCalledWith({
      where: { id_tercero: 99, id_empresa: 1 },
      transaction: expect.anything(),
    });
  });

  test('compra CRC recalcula CPP, stock, movimiento y totales', async () => {
    const item = crearItem({ stock_actual: 10, costo_promedio_ponderado: 1000, precio_venta_actual: 2000 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    const compra = await procesarCompra({
      id_empresa: 1,
      id_usuario: 2,
      id_proveedor: 3,
      numero_factura: 'F-100',
      impuestos: 700,
      lineas: [{ id_item: 1, cantidad: 10, costo_unitario: 500 }],
    });

    expect(item.update).toHaveBeenCalledWith(
      { stock_actual: 20, costo_promedio_ponderado: 750 },
      { transaction: expect.anything() }
    );
    expect(models.MovimientoInventario.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id_item: 1,
        tipo_movimiento: 'ENTRADA',
        cantidad: 10,
        stock_anterior: 10,
        stock_resultante: 20,
      }),
      { transaction: expect.anything() }
    );
    expect(compra.update).toHaveBeenCalledWith(
      { subtotal: 5000, total_compra: 5700 },
      { transaction: expect.anything() }
    );
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });

  test('compra USD usa el tipo de cambio BCCR de venta', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({ tipo_cambio_venta: 500 });
    const item = crearItem({
      stock_actual: 0,
      costo_promedio_ponderado: 0,
      precio_venta_actual: 5000,
    });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await procesarCompra({
      id_empresa: 1,
      id_usuario: 2,
      id_proveedor: 3,
      numero_factura: 'F-USD',
      moneda: 'USD',
      lineas: [{ id_item: 1, cantidad: 2, costo_unitario: 2 }],
    });

    expect(obtenerTipoCambioHoy).toHaveBeenCalledWith(1);
    expect(models.CompraProveedor.create).toHaveBeenCalledWith(
      expect.objectContaining({ tipo_cambio_aplicado: 500, moneda: 'USD' }),
      { transaction: expect.anything() }
    );
    expect(item.update).toHaveBeenCalledWith(
      { stock_actual: 2, costo_promedio_ponderado: 1000 },
      { transaction: expect.anything() }
    );
  });

  test('compra USD con tipo de cambio manual no consulta BCCR', async () => {
    const item = crearItem();
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await procesarCompra({
      id_empresa: 1,
      id_usuario: 2,
      id_proveedor: 3,
      numero_factura: 'F-USD-2',
      moneda: 'USD',
      tipo_cambio: 450,
      lineas: [{ id_item: 1, cantidad: 1, costo_unitario: 2 }],
    });

    expect(obtenerTipoCambioHoy).not.toHaveBeenCalled();
    expect(models.CompraProveedor.create).toHaveBeenCalledWith(
      expect.objectContaining({ tipo_cambio_aplicado: 450 }),
      { transaction: expect.anything() }
    );
  });

  test('falla si no hay tipo de cambio BCCR válido', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({ tipo_cambio_venta: 0 });
    models.ItemCatalogo.findOne.mockResolvedValue(crearItem());

    await expect(
      procesarCompra({
        id_empresa: 1,
        id_proveedor: 3,
        numero_factura: 'F-USD-3',
        moneda: 'USD',
        lineas: [{ id_item: 1, cantidad: 1, costo_unitario: 2 }],
      })
    ).rejects.toThrow('No hay tipo de cambio BCCR disponible');
  });

  test('genera alerta MARGEN cuando el CPP comprime el margen', async () => {
    models.Empresa.findByPk.mockResolvedValue({ umbral_alerta_margen: 30 });
    const item = crearItem({ stock_actual: 0, costo_promedio_ponderado: 0, precio_venta_actual: 800 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await procesarCompra({
      id_empresa: 1,
      id_usuario: 2,
      id_proveedor: 3,
      numero_factura: 'F-MARGEN',
      lineas: [{ id_item: 1, cantidad: 1, costo_unitario: 750 }],
    });

    expect(models.AlertaAnomalia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id_empresa: 1,
        id_item: 1,
        tipo_alerta: 'MARGEN',
        severidad: 'ALTA',
      }),
      { transaction: expect.anything() }
    );
  });

  test('rechaza ítem que no pertenece a la empresa', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(null);

    await expect(
      procesarCompra({
        id_empresa: 1,
        id_proveedor: 3,
        numero_factura: 'F-404',
        lineas: [{ id_item: 99, cantidad: 1, costo_unitario: 100 }],
      })
    ).rejects.toThrow('Ítem 99 no encontrado en la empresa');
  });
});

describe('procesarVenta', () => {
  test('rechaza cliente o turno de otra empresa', async () => {
    models.Tercero.findOne.mockResolvedValue(null);
    await expect(
      procesarVenta({ id_empresa: 1, id_cliente: 99, lineas: [{ id_item: 1, cantidad: 1 }] })
    ).rejects.toThrow('Cliente no encontrado');

    models.Tercero.findOne.mockResolvedValue({ id_tercero: 3 });
    models.TurnoCaja.findOne.mockResolvedValue(null);
    await expect(
      procesarVenta({ id_empresa: 1, turno_caja: 99, lineas: [{ id_item: 1, cantidad: 1 }] })
    ).rejects.toThrow('Turno de caja no encontrado');
  });

  test('venta CRC calcula margen, descuenta stock y registra salida', async () => {
    const item = crearItem({ stock_actual: 100, costo_promedio_ponderado: 500 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    const venta = await procesarVenta({
      id_empresa: 1,
      id_usuario: 2,
      id_cliente: 3,
      numero_comprobante: 'V-1',
      lineas: [{ id_item: 1, cantidad: 10, precio_unitario: 1000 }],
    });

    expect(models.DetalleVenta.create).toHaveBeenCalledWith(
      expect.objectContaining({
        cantidad: 10,
        precio_unitario: 1000,
        costo_unitario_momento: 500,
        subtotal_linea: 10000,
        margen_linea: 5000,
      }),
      { transaction: expect.anything() }
    );
    expect(item.update).toHaveBeenCalledWith(
      { stock_actual: 90, dias_cobertura_estimados: 63 },
      { transaction: expect.anything() }
    );
    expect(venta.update).toHaveBeenCalledWith(
      {
        subtotal: 10000,
        total_venta: 10000,
        costo_total_operativo: 5000,
        margen_neto_calculado: 5000,
        porcentaje_margen: 50,
      },
      { transaction: expect.anything() }
    );
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });

  test('aplica descuento porcentual antes de calcular el subtotal', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(crearItem({ stock_actual: 100, costo_promedio_ponderado: 500 }));

    const venta = await procesarVenta({
      id_empresa: 1,
      id_usuario: 2,
      descuento_pct: 10,
      lineas: [{ id_item: 1, cantidad: 1, precio_unitario: 1000 }],
    });

    expect(models.DetalleVenta.create).toHaveBeenCalledWith(
      expect.objectContaining({ precio_unitario: 900, subtotal_linea: 900 }),
      { transaction: expect.anything() }
    );
    expect(venta.update).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 900, total_venta: 900 }),
      { transaction: expect.anything() }
    );
  });

  test('venta USD usa el tipo de cambio BCCR de compra', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({ tipo_cambio_compra: 450 });
    models.ItemCatalogo.findOne.mockResolvedValue(
      crearItem({ stock_actual: 100, costo_promedio_ponderado: 400 })
    );

    await procesarVenta({
      id_empresa: 1,
      id_usuario: 2,
      moneda: 'USD',
      impuestos: 1,
      lineas: [{ id_item: 1, cantidad: 1, precio_unitario: 2 }],
    });

    expect(models.Venta.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_cambio_aplicado: 450,
        moneda: 'USD',
        impuestos: 450,
      }),
      { transaction: expect.anything() }
    );
  });

  test('rechaza venta USD sin tipo de cambio válido', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({ tipo_cambio_compra: 'x' });

    await expect(
      procesarVenta({
        id_empresa: 1,
        moneda: 'USD',
        lineas: [{ id_item: 1, cantidad: 1, precio_unitario: 2 }],
      })
    ).rejects.toThrow('No hay tipo de cambio BCCR disponible');
  });

  test('rechaza stock insuficiente sin descontar inventario', async () => {
    const item = crearItem({ stock_actual: 3 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await expect(
      procesarVenta({
        id_empresa: 1,
        lineas: [{ id_item: 1, cantidad: 5, precio_unitario: 1000 }],
      })
    ).rejects.toThrow('Stock insuficiente');

    expect(item.update).not.toHaveBeenCalled();
    expect(models.MovimientoInventario.create).not.toHaveBeenCalled();
  });

  test('un SERVICIO no exige stock ni genera movimiento', async () => {
    const item = crearItem({ tipo_item: 'SERVICIO', stock_actual: 0, costo_promedio_ponderado: 200 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await procesarVenta({
      id_empresa: 1,
      lineas: [{ id_item: 1, cantidad: 5, precio_unitario: 500 }],
    });

    expect(item.update).not.toHaveBeenCalled();
    expect(models.MovimientoInventario.create).not.toHaveBeenCalled();
    expect(models.DetalleVenta.create).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal_linea: 2500, margen_linea: 1500 }),
      { transaction: expect.anything() }
    );
  });

  test('genera alerta RUNWAY cuando la cobertura baja de 7 días', async () => {
    const item = crearItem({ stock_actual: 12, costo_promedio_ponderado: 500 });
    models.ItemCatalogo.findOne.mockResolvedValue(item);

    await procesarVenta({
      id_empresa: 1,
      lineas: [{ id_item: 1, cantidad: 10, precio_unitario: 1000 }],
    });

    expect(models.AlertaAnomalia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_alerta: 'RUNWAY',
        severidad: 'CRITICA',
        impacto_economico_estimado: 10000,
      }),
      { transaction: expect.anything() }
    );
  });

  test('genera alerta MARGEN global cuando el porcentaje queda bajo el umbral', async () => {
    models.Empresa.findByPk.mockResolvedValue({ umbral_alerta_margen: 20 });
    models.ItemCatalogo.findOne.mockResolvedValue(
      crearItem({ stock_actual: 100, costo_promedio_ponderado: 500 })
    );

    await procesarVenta({
      id_empresa: 1,
      numero_comprobante: 'V-MARGEN',
      lineas: [{ id_item: 1, cantidad: 1, precio_unitario: 500 }],
    });

    expect(models.AlertaAnomalia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_alerta: 'MARGEN',
        severidad: 'CRITICA',
        diagnostico_detalle: expect.stringContaining('V-MARGEN'),
      }),
      { transaction: expect.anything() }
    );
  });
});

describe('evaluarAlertaGasto', () => {
  const gasto = { id_gasto: 9, id_empresa: 1, id_categoria: 3, fecha_gasto: '2026-12-15' };

  test('sin categoría o sin presupuesto no genera alerta', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue(null);
    await expect(evaluarAlertaGasto(gasto)).resolves.toBeNull();

    models.CategoriaOperativa.findOne.mockResolvedValue({ presupuesto_mensual: 0 });
    await expect(evaluarAlertaGasto(gasto)).resolves.toBeNull();
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });

  test('gasto dentro del límite mensual no genera alerta', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue({
      nombre: 'Luz',
      presupuesto_mensual: 100000,
      umbral_desviacion_pct: 10,
    });
    models.GastoOperativo.sum.mockResolvedValue(105000);

    await expect(evaluarAlertaGasto(gasto)).resolves.toBeNull();
    expect(models.GastoOperativo.sum).toHaveBeenCalledWith('monto', {
      where: {
        id_empresa: 1,
        id_categoria: 3,
        fecha_gasto: { [Op.between]: ['2026-12-01', '2026-12-31'] },
      },
    });
  });

  test('gasto sobre el límite genera alerta FUGA con impacto económico', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue({
      nombre: 'Luz',
      presupuesto_mensual: 100000,
      umbral_desviacion_pct: 10,
    });
    models.GastoOperativo.sum.mockResolvedValue(120000);

    await evaluarAlertaGasto(gasto);

    expect(models.AlertaAnomalia.create).toHaveBeenCalledWith(
      expect.objectContaining({
        id_empresa: 1,
        id_gasto: 9,
        tipo_alerta: 'FUGA',
        severidad: 'ALTA',
        impacto_economico_estimado: 20000,
      })
    );
  });
});
