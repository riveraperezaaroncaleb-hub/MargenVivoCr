'use strict';

jest.mock('../../models', () => ({
  Venta: { findAll: jest.fn(), sum: jest.fn(), count: jest.fn(), findOne: jest.fn() },
  CompraProveedor: { findAll: jest.fn(), sum: jest.fn(), count: jest.fn() },
  GastoOperativo: { findAll: jest.fn(), sum: jest.fn(), count: jest.fn() },
  ItemCatalogo: { count: jest.fn() },
  AlertaAnomalia: { count: jest.fn() },
  BitacoraAuditoriaAcceso: { count: jest.fn() },
}));

const { Op } = require('sequelize');
const models = require('../../models');
const { resumen } = require('../../controllers/dashboardController');
const { crearRes, crearReq } = require('../helpers/mockHttp');

function configurarBaseDeDatos() {
  models.Venta.findAll.mockResolvedValue([{ total_venta: 1500, moneda: 'CRC', tipo_cambio_aplicado: null }]);
  models.Venta.count.mockResolvedValue(3);
  models.Venta.findOne.mockResolvedValue({ promedio: '22.5' });
  models.CompraProveedor.findAll.mockResolvedValue([{ total_compra: 800, moneda: 'CRC', tipo_cambio_aplicado: null }]);
  models.CompraProveedor.count.mockResolvedValue(2);
  models.GastoOperativo.findAll.mockResolvedValue([{ monto: 120, moneda: 'CRC' }]);
  models.GastoOperativo.count.mockResolvedValue(4);
  models.ItemCatalogo.count.mockResolvedValueOnce(10).mockResolvedValueOnce(2);
  models.AlertaAnomalia.count.mockResolvedValue(1);
  models.BitacoraAuditoriaAcceso.count.mockResolvedValue(9);
}

const usuario = (rol, idEmpresa = 5) => ({ user: { id_usuario: 1, id_empresa: idEmpresa, rol, roles: [rol] } });

beforeEach(() => {
  jest.clearAllMocks();
  configurarBaseDeDatos();
});

describe('dashboardController.resumen por rol', () => {
  test('Cliente no recibe cifras financieras y no se consulta ninguna tabla', async () => {
    const res = crearRes();

    await resumen(crearReq(usuario('Cliente')), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo).toEqual({ rol: 'Cliente', alcance: 'CLIENTE', datos_financieros: null });
    expect(models.Venta.sum).not.toHaveBeenCalled();
    expect(models.BitacoraAuditoriaAcceso.count).not.toHaveBeenCalled();
  });

  test('Colaborador recibe agregados de su empresa, sin bitácora', async () => {
    const res = crearRes();

    await resumen(crearReq(usuario('Colaborador', 5)), res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo.alcance).toBe('EMPRESA');
    expect(res.cuerpo.datos_financieros.ventas).toMatchObject({
      cantidad: 3,
      total: 1500,
      total_crc: 1500,
      pendiente_usd_sin_tc: 0,
      margen_promedio_pct: 22.5,
    });
    expect(res.cuerpo.datos_financieros.inventario.items_bajo_cobertura).toBe(2);
    expect(res.cuerpo.datos_financieros.alertas_abiertas).toBe(1);
    expect(res.cuerpo).not.toHaveProperty('actividad_bitacora_24h');
    expect(models.BitacoraAuditoriaAcceso.count).not.toHaveBeenCalled();
  });

  test('todas las consultas se filtran por la empresa del token', async () => {
    await resumen(crearReq(usuario('Colaborador', 5)), crearRes());

    const whereVenta = models.Venta.findAll.mock.calls[0][0].where;
    expect(whereVenta.id_empresa).toBe(5);
    expect(whereVenta[Op.or]).toEqual([{ estado: 'ACTIVA' }, { estado: null }]);
    expect(models.GastoOperativo.count.mock.calls[0][0].where).toEqual({ id_empresa: 5, [Op.or]: [{ estado: 'ACTIVO' }, { estado: null }] });
    expect(models.AlertaAnomalia.count.mock.calls[0][0].where).toEqual({ id_empresa: 5, estado: 'ABIERTA' });
  });

  test('Auditor recibe la actividad de bitácora de su empresa', async () => {
    const res = crearRes();

    await resumen(crearReq(usuario('Auditor', 5)), res);

    expect(res.cuerpo.actividad_bitacora_24h).toBe(9);
    expect(models.BitacoraAuditoriaAcceso.count.mock.calls[0][0].where.id_empresa).toBe(5);
  });

  test('Administrador recibe bitácora de 24 h limitada a su empresa', async () => {
    const res = crearRes();

    await resumen(crearReq(usuario('Administrador', 1)), res);

    expect(res.cuerpo.rol).toBe('Administrador');
    expect(res.cuerpo.actividad_bitacora_24h).toBe(9);
    expect(models.BitacoraAuditoriaAcceso.count.mock.calls[0][0].where.id_empresa).toBe(1);
  });

  test('valores nulos de la base (sin ventas) se devuelven como cero', async () => {
    models.Venta.findAll.mockResolvedValue([]);
    models.Venta.findOne.mockResolvedValue({ promedio: null });
    const res = crearRes();

    await resumen(crearReq(usuario('Colaborador')), res);

    expect(res.cuerpo.datos_financieros.ventas.total).toBe(0);
    expect(res.cuerpo.datos_financieros.ventas.margen_promedio_pct).toBe(0);
  });
});
