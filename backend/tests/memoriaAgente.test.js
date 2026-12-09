'use strict';

jest.mock('../models', () => ({
  MemoriaAgenteIA: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    destroy: jest.fn(),
  },
}));

const { MemoriaAgenteIA } = require('../models');
const memoriaCtrl = require('../controllers/memoriaAgenteController');

function crearRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('CRUD de MemoriaAgenteIA (/api/agentes-ia/memorias)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('crear sanitiza PII y persiste la memoria en BD con 201', async () => {
    MemoriaAgenteIA.create.mockImplementation(async (payload) => ({
      id_memoria: 1,
      ...payload,
    }));

    const req = {
      user: { id_empresa: 7, id_usuario: 3, rol: 'Administrador' },
      body: {
        numero_agente: 3,
        clave_memoria: 'preferencia_tono',
        rol_mensaje: 'system',
        contenido: 'Usar tono cercano, contacto admin@empresa.cr',
      },
    };
    const res = crearRes();

    await memoriaCtrl.crear(req, res);

    expect(res.statusCode).toBe(201);
    expect(MemoriaAgenteIA.create).toHaveBeenCalledTimes(1);
    expect(res.body.contenido).not.toContain('admin@empresa.cr');
    expect(res.body.id_empresa).toBe(7);
  });

  test('listar filtra por empresa y numero_agente', async () => {
    MemoriaAgenteIA.findAll.mockResolvedValue([
      { id_memoria: 2, numero_agente: 7, contenido: 'Margen mínimo 15%' },
    ]);

    const req = {
      user: { id_empresa: 7, id_usuario: 3, rol: 'Administrador' },
      query: { numero_agente: '7' },
    };
    const res = crearRes();

    await memoriaCtrl.listar(req, res);

    expect(res.statusCode).toBe(200);
    expect(MemoriaAgenteIA.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id_empresa: 7, numero_agente: 7 },
      })
    );
    expect(res.body).toHaveLength(1);
  });

  test('actualizar modifica contenido sanitizado y devuelve 200', async () => {
    const mockInstancia = {
      id_memoria: 5,
      update: jest.fn().mockResolvedValue(true),
    };
    MemoriaAgenteIA.findOne.mockResolvedValue(mockInstancia);

    const req = {
      params: { id: '5' },
      user: { id_empresa: 7, id_usuario: 3, rol: 'Administrador' },
      body: { contenido: 'Nuevo contexto operativo', activo: true },
    };
    const res = crearRes();

    await memoriaCtrl.actualizar(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockInstancia.update).toHaveBeenCalledWith(
      expect.objectContaining({ contenido: 'Nuevo contexto operativo', activo: true })
    );
  });

  test('eliminar borra el registro de memoria de la empresa', async () => {
    const mockInstancia = {
      id_memoria: 5,
      destroy: jest.fn().mockResolvedValue(true),
    };
    MemoriaAgenteIA.findOne.mockResolvedValue(mockInstancia);

    const req = {
      params: { id: '5' },
      user: { id_empresa: 7, id_usuario: 3, rol: 'Administrador' },
    };
    const res = crearRes();

    await memoriaCtrl.eliminar(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockInstancia.destroy).toHaveBeenCalledTimes(1);
  });
});
