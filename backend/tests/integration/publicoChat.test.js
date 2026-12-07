'use strict';

process.env.JWT_SECRET = 'x'.repeat(40);
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.TRUST_PROXY = '1';

jest.mock('../../config/database', () => ({
  authenticate: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../models', () => ({
  DocumentoRag: { findAll: jest.fn() },
  BitacoraAgenteIA: { create: jest.fn().mockResolvedValue({}) },
  Usuario: {},
  Rol: {},
  UsuarioRol: {},
  Empresa: {},
  ConsentimientoLegal: {},
  SolicitudEliminacionDatos: {},
  BitacoraAuditoriaAcceso: {},
  ItemCatalogo: {},
  GastoOperativo: {},
  CategoriaOperativa: {},
}));

jest.mock('../../services/agents/shared/iaModeloService', () => {
  const actual = jest.requireActual('../../services/agents/shared/iaModeloService');
  return {
    ...actual,
    consultarModelo: jest.fn(),
    registrarEjecucion: jest.fn().mockResolvedValue(undefined),
  };
});

const http = require('http');
const app = require('../../app');
app.set('trust proxy', 1);
const { DocumentoRag } = require('../../models');
const iaModelo = require('../../services/agents/shared/iaModeloService');
const { RESPUESTA_SIN_FRAGMENTOS } = require('../../services/ragPublicoService');

let server;
let baseUrl;

beforeAll((done) => {
  server = http.createServer(app);
  server.listen(0, '127.0.0.1', () => {
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});

beforeEach(() => {
  jest.clearAllMocks();
});

async function postChat(body, ip = '10.0.0.1') {
  const res = await fetch(`${baseUrl}/api/publico/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': ip,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('POST /api/publico/chat (Landing RAG)', () => {
  test('sin fragmentos públicos responde mensaje fijo y NO llama al modelo', async () => {
    DocumentoRag.findAll.mockResolvedValue([]);

    const { status, data } = await postChat({ pregunta: '¿Qué horarios tienen?' }, '10.0.1.1');

    expect(status).toBe(200);
    expect(data.respuesta).toBe(RESPUESTA_SIN_FRAGMENTOS);
    expect(iaModelo.consultarModelo).not.toHaveBeenCalled();
    expect(DocumentoRag.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { es_publico: true, activo: true },
      })
    );
  });

  test('filtra es_publico=true en SQL, enmascara PII, delimita <pregunta_usuario> y registra LANDING_RAG con ip_hash', async () => {
    DocumentoRag.findAll.mockResolvedValue([
      {
        id_documento: 1,
        id_empresa: 1,
        titulo: 'Garantías Públicas',
        categoria_doc: 'Atención',
        fuente_referencia: 'PUB-01',
        contenido_texto: 'Todos los productos tienen garantía de 30 días hábiles.',
      },
    ]);
    iaModelo.consultarModelo.mockResolvedValue({
      texto: 'La garantía es de 30 días hábiles [1].',
      tokens: 45,
      proveedor: 'gemini:gemini-2.0-flash',
      parcial: false,
    });

    const { status, data } = await postChat(
      { pregunta: 'Mi correo ana@empresa.cr tel 8888-1234 ¿cuántos días de garantía?' },
      '192.168.1.55'
    );

    expect(status).toBe(200);
    expect(data.respuesta).toContain('[1]');
    expect(iaModelo.consultarModelo).toHaveBeenCalledTimes(1);
    const callArg = iaModelo.consultarModelo.mock.calls[0][0];
    expect(callArg.usuario).toContain('<pregunta_usuario>');
    expect(callArg.usuario).toContain('</pregunta_usuario>');
    expect(callArg.usuario).not.toContain('ana@empresa.cr');
    expect(callArg.usuario).not.toContain('8888-1234');

    expect(iaModelo.registrarEjecucion).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre_agente: 'LANDING_RAG',
        resumen_entrada: expect.objectContaining({
          ip_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      })
    );
    expect(JSON.stringify(iaModelo.registrarEjecucion.mock.calls[0][0])).not.toContain('192.168.1.55');
  });

  test('entrada de 301 caracteres responde 422', async () => {
    const { status } = await postChat({ pregunta: 'a'.repeat(301) }, '10.0.1.2');
    expect(status).toBe(422);
    expect(iaModelo.consultarModelo).not.toHaveBeenCalled();
  });

  test('si falta la API key responde 503 genérico y no expone la llave', async () => {
    DocumentoRag.findAll.mockResolvedValue([
      {
        id_documento: 1,
        id_empresa: 1,
        titulo: 'Garantías Públicas',
        categoria_doc: 'Atención',
        fuente_referencia: 'PUB-01',
        contenido_texto: 'Garantía de 30 días.',
      },
    ]);
    const err = new Error('Falta API key secreto-super-privado');
    err.code = 'IA_API_KEY_FALTANTE';
    err.status = 503;
    iaModelo.consultarModelo.mockRejectedValue(err);

    const { status, data } = await postChat({ pregunta: 'garantía' }, '10.0.1.3');
    expect(status).toBe(503);
    expect(data.error).toBe('Servicio de asistente temporalmente no disponible.');
    expect(JSON.stringify(data)).not.toContain('secreto-super-privado');
  });

  test('el 11.º request en un minuto responde 429', async () => {
    DocumentoRag.findAll.mockResolvedValue([]);
    for (let i = 0; i < 10; i += 1) {
      const r = await postChat({ pregunta: 'hola' }, '10.0.1.99');
      expect(r.status).toBe(200);
    }
    const onceavo = await postChat({ pregunta: 'hola' }, '10.0.1.99');
    expect(onceavo.status).toBe(429);
  });
});
