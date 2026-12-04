'use strict';

jest.mock('../../services/bccrService', () => ({
  obtenerTipoCambioHoy: jest.fn(),
}));

jest.mock('../../models', () => ({
  Empresa: { findByPk: jest.fn() },
  ItemCatalogo: { findOne: jest.fn(), create: jest.fn(), update: jest.fn() },
  DetalleVenta: { sum: jest.fn(), create: jest.fn() },
  Venta: { create: jest.fn(), update: jest.fn() },
  GastoOperativo: { sum: jest.fn(), create: jest.fn() },
  CategoriaOperativa: { findOne: jest.fn(), create: jest.fn(), update: jest.fn() },
  AlertaAnomalia: { create: jest.fn() },
  CompraProveedor: { create: jest.fn() },
  DetalleCompra: { create: jest.fn() },
  MovimientoInventario: { create: jest.fn() },
}));

const models = require('../../models');
const { obtenerTipoCambioHoy } = require('../../services/bccrService');
const simulation = require('../../services/simulationService');

function empresa(overrides = {}) {
  return {
    id_empresa: 1,
    umbral_alerta_margen: '15.00',
    dias_cobertura_minima: 15,
    ...overrides,
  };
}

function item(overrides = {}) {
  return {
    id_item: 10,
    id_empresa: 1,
    nombre: 'Café molido',
    sku: 'CAF-001',
    tipo_item: 'PRODUCTO',
    precio_venta_actual: '2000.0000',
    costo_promedio_ponderado: '1000.0000',
    stock_actual: '20.0000',
    dias_cobertura_estimados: 20,
    ...overrides,
  };
}

function categoria(overrides = {}) {
  return {
    id_categoria: 3,
    id_empresa: 1,
    nombre: 'Servicios',
    presupuesto_mensual: '100000.00',
    umbral_desviacion_pct: '15.00',
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  models.Empresa.findByPk.mockResolvedValue(empresa());
  models.ItemCatalogo.findOne.mockResolvedValue(item());
  models.DetalleVenta.sum.mockResolvedValue(30);
  models.GastoOperativo.sum.mockResolvedValue(50000);
  models.CategoriaOperativa.findOne.mockResolvedValue(categoria());
  obtenerTipoCambioHoy.mockResolvedValue({
    tipo_cambio_compra: 500,
    tipo_cambio_venta: 510,
    fuente: 'BCCR',
  });
});

describe('simulationService.simularImpacto: compras y CPP', () => {
  test('recalcula el CPP con la compra en CRC sin escribir en la base de datos', async () => {
    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'COMPRA',
      moneda: 'CRC',
      lineas: [{ id_item: 10, cantidad: 20, costo_unitario: 1300 }],
    });

    const comparacion = resultado.comparacion[0];
    expect(comparacion.actual.cpp).toBe(1000);
    expect(comparacion.simulado.cpp).toBe(1150);
    expect(comparacion.delta.cpp).toBe(150);
    expect(comparacion.simulado.stock).toBe(40);
    expect(resultado.es_simulacion).toBe(true);
    expect(obtenerTipoCambioHoy).not.toHaveBeenCalled();
    expect(models.ItemCatalogo.update).not.toHaveBeenCalled();
    expect(models.AlertaAnomalia.create).not.toHaveBeenCalled();
  });

  test('convierte costos USD con el tipo de cambio manual y recalcula el CPP', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(
      item({ stock_actual: '10.0000', costo_promedio_ponderado: '500.0000' })
    );

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'COMPRA',
      moneda: 'USD',
      tipo_cambio: 500,
      lineas: [{ id_item: 10, cantidad: 10, costo_unitario: 2 }],
    });

    const comparacion = resultado.comparacion[0];
    expect(comparacion.simulado.cpp).toBe(750);
    expect(resultado.tipo_cambio).toEqual({ valor: 500, fuente: 'MANUAL', lado: 'venta' });
  });

  test('usa la fuente alterna del BCCR cuando no hay credenciales oficiales', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({
      tipo_cambio_compra: 505,
      tipo_cambio_venta: 515,
      fuente: 'open.er-api.com',
    });

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'COMPRA',
      moneda: 'USD',
      lineas: [{ id_item: 10, cantidad: 1, costo_unitario: 1 }],
    });

    expect(obtenerTipoCambioHoy).toHaveBeenCalledWith(1);
    expect(resultado.tipo_cambio).toMatchObject({
      valor: 515,
      fuente: 'open.er-api.com',
      lado: 'venta',
    });
  });

  test('rechaza una compra sin líneas', async () => {
    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'COMPRA',
        moneda: 'CRC',
        lineas: [],
      })
    ).rejects.toMatchObject({ code: 'SIN_LINEAS' });
  });
});

describe('simulationService.simularImpacto: ventas, descuentos y margen', () => {
  test('aplica descuento y tipo de cambio BCCR al margen neto de la venta', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(
      item({
        stock_actual: '50.0000',
        costo_promedio_ponderado: '600.0000',
        precio_venta_actual: '1000.0000',
      })
    );

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'VENTA',
      moneda: 'USD',
      descuento_pct: 10,
      lineas: [{ id_item: 10, cantidad: 5, precio_unitario: 2 }],
    });

    const comparacion = resultado.comparacion[0];
    expect(obtenerTipoCambioHoy).toHaveBeenCalledWith(1);
    expect(resultado.tipo_cambio).toMatchObject({ valor: 500, lado: 'compra' });
    expect(comparacion.simulado.precio_venta).toBe(900);
    expect(comparacion.simulado.margen_unitario).toBe(300);
    expect(comparacion.simulado.margen_pct).toBe(33.33);
    expect(comparacion.simulado.stock).toBe(45);
    expect(comparacion.delta.margen_pct).toBe(-6.67);
  });

  test('proyecta el impacto en días de cobertura usando el promedio de 30 días', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(
      item({
        stock_actual: '100.0000',
        costo_promedio_ponderado: '500.0000',
        precio_venta_actual: '1000.0000',
      })
    );
    models.DetalleVenta.sum.mockResolvedValue(300);

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'VENTA',
      moneda: 'CRC',
      lineas: [{ id_item: 10, cantidad: 30, precio_unitario: 1000 }],
    });

    const comparacion = resultado.comparacion[0];
    expect(comparacion.actual.dias_cobertura).toBe(10);
    expect(comparacion.simulado.dias_cobertura).toBe(7);
    expect(resultado.nivel_riesgo).toBe('ADVERTENCIA');
    expect(resultado.alertas_potenciales).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tipo: 'RUNWAY', severidad: 'ALTA', id_item: 10 }),
      ])
    );
  });

  test('rechaza la venta si no hay stock suficiente', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(item({ stock_actual: '2.0000' }));

    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'VENTA',
        moneda: 'CRC',
        lineas: [{ id_item: 10, cantidad: 5, precio_unitario: 2000 }],
      })
    ).rejects.toMatchObject({ code: 'STOCK_INSUFICIENTE' });
  });
});

describe('simulationService.simularImpacto: ajuste de precios', () => {
  test('detecta margen crítico cuando el nuevo precio deja menos del 5%', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(
      item({
        stock_actual: '100.0000',
        costo_promedio_ponderado: '980.0000',
        precio_venta_actual: '1000.0000',
      })
    );

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'AJUSTE_PRECIO',
      moneda: 'CRC',
      id_item: 10,
      precio_nuevo: 990,
    });

    expect(resultado.nivel_riesgo).toBe('CRITICO');
    expect(resultado.alertas_potenciales).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tipo: 'MARGEN', severidad: 'CRITICA', id_item: 10 }),
      ])
    );
    expect(resultado.comparacion[0].simulado.margen_pct).toBe(1.01);
  });

  test('acepta variación porcentual y actualiza el precio simulado', async () => {
    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'AJUSTE_PRECIO',
      moneda: 'CRC',
      id_item: 10,
      variacion_pct: 10,
    });

    expect(resultado.comparacion[0].simulado.precio_venta).toBe(2200);
    expect(resultado.comparacion[0].delta.precio_venta).toBe(200);
  });
});

describe('simulationService.simularImpacto: gastos operativos y presupuesto', () => {
  test('marca riesgo crítico cuando el gasto supera el límite de desviación', async () => {
    models.GastoOperativo.sum.mockResolvedValue(100000);

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'GASTO',
      moneda: 'CRC',
      id_categoria: 3,
      monto: 20000,
    });

    expect(resultado.nivel_riesgo).toBe('CRITICO');
    expect(resultado.gasto_presupuesto.simulado.acumulado).toBe(120000);
    expect(resultado.gasto_presupuesto.simulado.excede_presupuesto).toBe(true);
    expect(resultado.gasto_presupuesto.simulado.excede_limite).toBe(true);
    expect(resultado.alertas_potenciales).toEqual(
      expect.arrayContaining([expect.objectContaining({ tipo: 'FUGA', severidad: 'CRITICA' })])
    );
  });

  test('advierte cuando el gasto supera el presupuesto pero no el límite', async () => {
    models.GastoOperativo.sum.mockResolvedValue(90000);

    const resultado = await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'GASTO',
      moneda: 'CRC',
      id_categoria: 3,
      monto: 20000,
    });

    expect(resultado.nivel_riesgo).toBe('ADVERTENCIA');
    expect(resultado.gasto_presupuesto.simulado.excede_presupuesto).toBe(true);
    expect(resultado.gasto_presupuesto.simulado.excede_limite).toBe(false);
    expect(resultado.alertas_potenciales).toEqual(
      expect.arrayContaining([expect.objectContaining({ tipo: 'FUGA', severidad: 'ALTA' })])
    );
  });
});

describe('simulationService.simularImpacto: ausencia de efectos secundarios', () => {
  test('ningún escenario crea, actualiza ni elimina registros', async () => {
    await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'COMPRA',
      moneda: 'CRC',
      lineas: [{ id_item: 10, cantidad: 5, costo_unitario: 1000 }],
    });
    await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'VENTA',
      moneda: 'CRC',
      lineas: [{ id_item: 10, cantidad: 5, precio_unitario: 2000 }],
    });
    await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'AJUSTE_PRECIO',
      moneda: 'CRC',
      id_item: 10,
      precio_nuevo: 1800,
    });
    await simulation.simularImpacto({
      id_empresa: 1,
      tipo_operacion: 'GASTO',
      moneda: 'CRC',
      id_categoria: 3,
      monto: 1000,
    });

    const escrituras = [
      models.ItemCatalogo.create,
      models.ItemCatalogo.update,
      models.DetalleVenta.create,
      models.Venta.create,
      models.Venta.update,
      models.GastoOperativo.create,
      models.CategoriaOperativa.create,
      models.CategoriaOperativa.update,
      models.AlertaAnomalia.create,
      models.CompraProveedor.create,
      models.DetalleCompra.create,
      models.MovimientoInventario.create,
    ];
    escrituras.forEach((escritura) => expect(escritura).not.toHaveBeenCalled());
    expect(models.DetalleVenta.sum).toHaveBeenCalled();
  });
});

describe('simulationService.simularImpacto: validaciones estrictas', () => {
  test('rechaza cantidades no positivas', async () => {
    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'COMPRA',
        moneda: 'CRC',
        lineas: [{ id_item: 10, cantidad: -1, costo_unitario: 100 }],
      })
    ).rejects.toMatchObject({ code: 'DATOS_INVALIDOS' });
  });

  test('rechaza monedas distintas de CRC o USD', async () => {
    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'COMPRA',
        moneda: 'EUR',
        lineas: [{ id_item: 10, cantidad: 1, costo_unitario: 100 }],
      })
    ).rejects.toMatchObject({ code: 'DATOS_INVALIDOS' });
  });

  test('rechaza un ítem que no pertenece a la empresa', async () => {
    models.ItemCatalogo.findOne.mockResolvedValue(null);

    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'COMPRA',
        moneda: 'CRC',
        lineas: [{ id_item: 99, cantidad: 1, costo_unitario: 100 }],
      })
    ).rejects.toMatchObject({ code: 'ITEM_NO_ENCONTRADO' });
  });

  test('rechaza una categoría inexistente', async () => {
    models.CategoriaOperativa.findOne.mockResolvedValue(null);

    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'GASTO',
        moneda: 'CRC',
        id_categoria: 99,
        monto: 1000,
      })
    ).rejects.toMatchObject({ code: 'CATEGORIA_NO_ENCONTRADA' });
  });

  test('exige tipo de cambio cuando la moneda es USD y BCCR no devuelve datos', async () => {
    obtenerTipoCambioHoy.mockResolvedValue({
      tipo_cambio_compra: null,
      tipo_cambio_venta: null,
      fuente: 'SIN_DATOS',
    });

    await expect(
      simulation.simularImpacto({
        id_empresa: 1,
        tipo_operacion: 'COMPRA',
        moneda: 'USD',
        lineas: [{ id_item: 10, cantidad: 1, costo_unitario: 100 }],
      })
    ).rejects.toMatchObject({ code: 'TIPO_CAMBIO_NO_DISPONIBLE' });
  });

  test('rechaza un tipo de operación desconocido', async () => {
    await expect(
      simulation.simularImpacto({ id_empresa: 1, tipo_operacion: 'DEVOLUCION' })
    ).rejects.toMatchObject({ code: 'TIPO_OPERACION_INVALIDO' });
  });
});
