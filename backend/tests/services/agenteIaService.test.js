'use strict';

jest.mock('../../models', () => ({
  ConsentimientoLegal: { count: jest.fn() },
  SolicitudEliminacionDatos: { count: jest.fn() },
  BitacoraAuditoriaAcceso: { count: jest.fn() },
  BitacoraAgenteIA: { findAll: jest.fn() },
  Usuario: {},
  ItemCatalogo: {},
  GastoOperativo: {},
  CategoriaOperativa: {},
  DocumentoRag: {},
}));
jest.mock('../../services/agents/shared/iaModeloService', () => ({
  consultarModelo: jest.fn(),
  registrarEjecucion: jest.fn().mockResolvedValue(undefined),
  resumenSeguro: jest.fn((valor) => JSON.stringify(valor)),
  obtenerConfiguracionModelo: jest.fn(),
}));
jest.mock('../../services/agents/ag01FacturaService', () => ({ analizarFactura: jest.fn() }));
jest.mock('../../services/agents/ag07MargenesService', () => ({ analizarMargenes: jest.fn() }));

const models = require('../../models');
const iaModelo = require('../../services/agents/shared/iaModeloService');
const agentes = require('../../services/agenteIaService');

const RESPUESTA_IA = { texto: 'Diagnóstico de prueba', proveedor: 'heuristica-local', tokens: 0, parcial: false };

beforeEach(() => {
  jest.clearAllMocks();
  iaModelo.consultarModelo.mockResolvedValue(RESPUESTA_IA);
  iaModelo.registrarEjecucion.mockResolvedValue(undefined);
});

describe('agenteIaService: catálogo y RBAC', () => {
  test('expone los 8 agentes con roles permitidos definidos', () => {
    const lista = agentes.listarAgentes();
    expect(lista).toHaveLength(8);
    expect(lista.map((a) => a.codigo)).toEqual(
      ['AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08']
    );
    lista.forEach((agente) => expect(agente.roles_permitidos.length).toBeGreaterThan(0));
  });

  test('rechaza un agente inexistente con código AGENTE_NO_ENCONTRADO', async () => {
    await expect(
      agentes.ejecutarAgente({ numero: 99, id_empresa: 1, roles: ['Administrador'] })
    ).rejects.toMatchObject({ code: 'AGENTE_NO_ENCONTRADO' });
  });

  test('rechaza a un rol no autorizado y NO registra ejecución ni consulta datos', async () => {
    await expect(
      agentes.ejecutarAgente({ numero: 8, id_empresa: 1, roles: ['Cliente'] })
    ).rejects.toMatchObject({ code: 'ROL_NO_AUTORIZADO' });

    expect(models.ConsentimientoLegal.count).not.toHaveBeenCalled();
    expect(iaModelo.registrarEjecucion).not.toHaveBeenCalled();
  });
});

describe('agenteIaService: AG-08 Gobernanza (aislamiento por empresa)', () => {
  test('cuenta consentimientos y solicitudes solo de la empresa solicitante', async () => {
    models.ConsentimientoLegal.count.mockResolvedValue(4);
    models.SolicitudEliminacionDatos.count.mockResolvedValue(1);
    models.BitacoraAuditoriaAcceso.count.mockResolvedValue(20);

    await agentes.ejecutarAgente({ numero: 8, id_empresa: 5, id_usuario: 2, roles: ['Auditor'] });

    const filtroConsent = models.ConsentimientoLegal.count.mock.calls[0][0].include[0];
    expect(filtroConsent.where).toEqual({ id_empresa: 5 });
    expect(filtroConsent.required).toBe(true);

    const filtroSolic = models.SolicitudEliminacionDatos.count.mock.calls[0][0].include[0];
    expect(filtroSolic.where).toEqual({ id_empresa: 5 });
    expect(models.BitacoraAuditoriaAcceso.count).toHaveBeenCalledWith({ where: { id_empresa: 5 } });
  });

  test('devuelve el resultado estructurado y registra la ejecución en bitácora', async () => {
    models.ConsentimientoLegal.count.mockResolvedValue(4);
    models.SolicitudEliminacionDatos.count.mockResolvedValue(1);
    models.BitacoraAuditoriaAcceso.count.mockResolvedValue(20);

    const resultado = await agentes.ejecutarAgente({ numero: 8, id_empresa: 5, id_usuario: 2, roles: ['Auditor'] });

    expect(resultado).toEqual(
      expect.objectContaining({
        numero_agente: 8,
        codigo_agente: 'AG-08',
        estado_ejecucion: 'EXITOSA',
        diagnostico: 'Diagnóstico de prueba',
        datos: expect.objectContaining({
          normativa: 'Ley N.º 8968 Costa Rica',
          consentimientos_registrados: 4,
          solicitudes_baja_pendientes: 1,
        }),
      })
    );
    expect(iaModelo.registrarEjecucion).toHaveBeenCalledWith(
      expect.objectContaining({ id_empresa: 5, id_usuario: 2, numero_agente: 8, estado_ejecucion: 'EXITOSA' })
    );
  });
});

describe('agenteIaService: manejo de fallos del modelo de IA', () => {
  test('si el proveedor de IA falla, el agente responde FALLIDA y aun así registra la bitácora', async () => {
    models.ConsentimientoLegal.count.mockResolvedValue(0);
    models.SolicitudEliminacionDatos.count.mockResolvedValue(0);
    models.BitacoraAuditoriaAcceso.count.mockResolvedValue(0);
    iaModelo.consultarModelo.mockRejectedValue(new Error('timeout del proveedor'));

    const resultado = await agentes.ejecutarAgente({ numero: 8, id_empresa: 5, roles: ['Administrador'] });

    expect(resultado.estado_ejecucion).toBe('FALLIDA');
    expect(resultado.diagnostico).toBe('No fue posible completar el análisis del agente.');
    expect(iaModelo.registrarEjecucion).toHaveBeenCalledWith(
      expect.objectContaining({ estado_ejecucion: 'FALLIDA' })
    );
  });

  test('respuesta parcial del modelo se marca como PARCIAL', async () => {
    models.ConsentimientoLegal.count.mockResolvedValue(0);
    models.SolicitudEliminacionDatos.count.mockResolvedValue(0);
    models.BitacoraAuditoriaAcceso.count.mockResolvedValue(0);
    iaModelo.consultarModelo.mockResolvedValue({ ...RESPUESTA_IA, parcial: true });

    const resultado = await agentes.ejecutarAgente({ numero: 8, id_empresa: 5, roles: ['Administrador'] });

    expect(resultado.estado_ejecucion).toBe('PARCIAL');
  });
});

describe('agenteIaService.listarBitacora', () => {
  test('limita el número de registros entre 1 y 200', async () => {
    models.BitacoraAgenteIA.findAll.mockResolvedValue([]);

    await agentes.listarBitacora({ id_empresa: 5, limite: 999 });
    expect(models.BitacoraAgenteIA.findAll.mock.calls[0][0].limit).toBe(200);

    await agentes.listarBitacora({ id_empresa: 5, limite: -4 });
    expect(models.BitacoraAgenteIA.findAll.mock.calls[1][0].limit).toBe(1);
  });
});
