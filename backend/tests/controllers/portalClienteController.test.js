'use strict';

jest.mock('../../models', () => ({
  ItemCatalogo: { findAll: jest.fn() },
  CategoriaOperativa: {},
  IndicadorEconomico: { findOne: jest.fn() },
  Venta: { findAll: jest.fn(), findOne: jest.fn() },
  DetalleVenta: {},
  Tercero: { findAll: jest.fn() },
  Usuario: { findOne: jest.fn() },
}));

jest.mock('../../utils/fieldCrypto', () => ({
  indiceCiego: (valor) => `hash:${valor}`,
}));

jest.mock('../../utils/auditLogger', () => ({
  logAccess: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../services/agenteIaService', () => ({
  ejecutarAgente: jest.fn(),
}));

const models = require('../../models');
const { authorizeRoles } = require('../../middlewares/roleMiddleware');
const portalClienteController = require('../../controllers/portalClienteController');
const { crearReq, crearRes } = require('../helpers/mockHttp');

beforeEach(() => jest.clearAllMocks());

describe('portalCliente: control de acceso por rol', () => {
  test('un Colaborador recibe 403 en las rutas del Portal del Cliente', async () => {
    const middleware = authorizeRoles('Cliente');
    const req = crearReq({ user: { id_usuario: 2, id_empresa: 1, roles: ['Colaborador'] } });
    const res = crearRes();
    const next = jest.fn();

    await middleware(req, res, next);

    expect(res.codigo).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  test('un Cliente recibe sus propias compras y no las de otro cliente (403 al intentar otro id)', async () => {
    models.Usuario.findOne.mockResolvedValue({ id_usuario: 10, identificacion: '1-1111-1111' });
    models.Tercero.findAll.mockResolvedValue([{ id_tercero: 44 }]);
    models.Venta.findAll.mockResolvedValue([
      {
        id_venta: 101,
        numero_comprobante: 'FAC-001',
        moneda: 'CRC',
        total_venta: 15000,
        detalles: [],
      },
    ]);

    const resLista = crearRes();
    await portalClienteController.listarMisCompras(
      crearReq({ user: { id_usuario: 10, id_empresa: 1, roles: ['Cliente'] } }),
      resLista
    );

    expect(resLista.codigo).toBe(200);
    expect(resLista.cuerpo).toHaveLength(1);
    expect(JSON.stringify(resLista.cuerpo)).not.toContain('costo');
    expect(JSON.stringify(resLista.cuerpo)).not.toContain('margen');

    // Intento de acceder a una compra de otro usuario/tercero
    models.Venta.findOne.mockResolvedValue({
      id_venta: 999,
      id_usuario: 99,
      id_cliente: 88,
      numero_comprobante: 'FAC-AJENA',
    });

    const resAjena = crearRes();
    await portalClienteController.obtenerMiCompraPorId(
      crearReq({
        params: { id: '999' },
        user: { id_usuario: 10, id_empresa: 1, roles: ['Cliente'] },
      }),
      resAjena
    );

    expect(resAjena.codigo).toBe(403);
  });

  test('catálogo del cliente incluye precios CRC/USD sin costo ni CPP', async () => {
    models.ItemCatalogo.findAll.mockResolvedValue([
      {
        id_item: 5,
        sku: 'SKU-01',
        codigo_cabys: '4111100000000',
        nombre: 'Producto Demo',
        tipo_item: 'PRODUCTO',
        unidad_medida: 'Unid',
        precio_venta_actual: 5200,
        stock_actual: 12,
        categoria: { nombre: 'General' },
      },
    ]);
    models.IndicadorEconomico.findOne.mockResolvedValue({
      tipo_cambio_compra: 510,
      tipo_cambio_venta: 520,
      fecha_referencia: '2026-12-07',
      fuente: 'BCCR',
    });

    const res = crearRes();
    await portalClienteController.obtenerCatalogo(
      crearReq({ user: { id_usuario: 10, id_empresa: 1, roles: ['Cliente'] } }),
      res
    );

    expect(res.codigo).toBe(200);
    expect(res.cuerpo.items[0].precio_crc).toBe(5200);
    expect(res.cuerpo.items[0].precio_usd).toBe(10);
    const serializado = JSON.stringify(res.cuerpo);
    expect(serializado).not.toContain('costo_promedio_ponderado');
    expect(serializado).not.toContain('margen');
  });
});
