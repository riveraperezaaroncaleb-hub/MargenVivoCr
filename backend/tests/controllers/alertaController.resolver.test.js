'use strict';

/**
 * C6: el estado de la alerta se valida (ABIERTA, EN_REVISION, RESUELTA) y cualquier cierre exige nota real.
 */

jest.mock('../../models', () => ({
  AlertaAnomalia: { findAll: jest.fn(), findOne: jest.fn() },
  ItemCatalogo: {},
}));

const models = require('../../models');
const alertaCtrl = require('../../controllers/alertaController');
const { crearReq, crearRes } = require('../helpers/mockHttp');

const usuario = { id_usuario: 3, id_empresa: 1, roles: ['Administrador'] };

function alertaAbierta() {
  return { id_alerta: 10, estado: 'ABIERTA', update: jest.fn().mockResolvedValue(true) };
}

beforeEach(() => {
  jest.clearAllMocks();
});

async function resolver(body, alerta = alertaAbierta()) {
  models.AlertaAnomalia.findOne.mockResolvedValue(alerta);
  const res = crearRes();
  await alertaCtrl.resolver(crearReq({ user: usuario, params: { id: '10' }, body }), res);
  return { res, alerta };
}

describe('cierre de alertas: nota obligatoria y estados válidos', () => {
  test('RESUELTA sin nota responde 400 y no actualiza la alerta', async () => {
    const { res, alerta } = await resolver({ estado: 'RESUELTA' });

    expect(res.codigo).toBe(400);
    expect(alerta.update).not.toHaveBeenCalled();
  });

  test('una nota formada solo por espacios no cuenta como nota de cierre', async () => {
    const { res, alerta } = await resolver({ estado: 'RESUELTA', justificacion_cierre: '     ' });

    expect(res.codigo).toBe(400);
    expect(alerta.update).not.toHaveBeenCalled();
  });

  test('una nota que no es texto (número u objeto) se rechaza', async () => {
    const { res } = await resolver({ estado: 'RESUELTA', justificacion_cierre: 12345 });
    expect(res.codigo).toBe(400);
  });

  test('un estado fuera del ciclo de vida se rechaza', async () => {
    const { res, alerta } = await resolver({ estado: 'CERRADA', justificacion_cierre: 'Revisado con contabilidad' });

    expect(res.codigo).toBe(400);
    expect(alerta.update).not.toHaveBeenCalled();
  });

  test('RESUELTA con nota válida cierra la alerta y guarda la nota sin espacios sobrantes', async () => {
    const { res, alerta } = await resolver({
      estado: 'RESUELTA',
      justificacion_cierre: '  Proveedor confirmó la factura correcta  ',
    });

    expect(res.codigo).toBe(200);
    expect(alerta.update).toHaveBeenCalledWith(
      expect.objectContaining({
        estado: 'RESUELTA',
        justificacion_cierre: 'Proveedor confirmó la factura correcta',
        resuelta_por: 3,
      })
    );
  });

  test('EN_REVISION con nota pasa el ciclo intermedio', async () => {
    const { res, alerta } = await resolver({ estado: 'EN_REVISION', justificacion_cierre: 'Se pidió respaldo' });

    expect(res.codigo).toBe(200);
    expect(alerta.update).toHaveBeenCalledWith(expect.objectContaining({ estado: 'EN_REVISION' }));
  });
});
