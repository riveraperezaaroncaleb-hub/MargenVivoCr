'use strict';

const http = require('http');

jest.mock('../models', () => ({
  DocumentoRag: {
    findAll: jest.fn(),
  },
  BitacoraAgenteIA: {
    create: jest.fn(),
  },
  sequelize: {
    authenticate: jest.fn().mockResolvedValue(true),
  },
}));

jest.mock('../services/agents/shared/iaModeloService', () => ({
  consultarModelo: jest.fn(),
}));

const app = require('../app');
const { DocumentoRag, BitacoraAgenteIA } = require('../models');
const { consultarModelo } = require('../services/agents/shared/iaModeloService');
const {
  hashearIp,
  resetearEstadoPublico,
  _registroRateLimit,
} = require('../services/publicoChatService');

let servidor;
let baseUrl;

beforeAll((done) => {
  servidor = http.createServer(app);
  servidor.listen(0, '127.0.0.1', () => {
    const { port } = servidor.address();
    baseUrl = `http://127.0.0.1:${port}`;
    done();
  });
});

afterAll((done) => {
  if (!servidor) return done();
  servidor.close(done);
});

beforeEach(() => {
  jest.clearAllMocks();
  resetearEstadoPublico();

  DocumentoRag.findAll.mockResolvedValue([
    {
      id_documento: 10,
      titulo: 'Planes y precios MargenVivo',
      categoria_doc: 'Producto',
      contenido_texto:
        'MargenVivo ofrece un plan PYME desde ₡25,000 mensuales con facturación electrónica y control de márgenes.',
      fuente_referencia: 'https://margenvivo.cr/precios',
    },
  ]);

  consultarModelo.mockResolvedValue({
    texto: 'El plan PYME de MargenVivo inicia en ₡25,000 mensuales [1].',
    tokens: 95,
    proveedor: 'simulado:test',
    parcial: false,
  });
});

async function postChat(body, ip = '190.10.20.30') {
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

describe('POST /api/publico/chat', () => {
  test('consulta solo documentos con es_publico = true y responde con citas usando el modelo simulado', async () => {
    const { status, data } = await postChat({
      pregunta: '¿Cuánto cuesta el plan PYME de MargenVivo?',
    });

    expect(status).toBe(200);
    expect(DocumentoRag.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { es_publico: true, activo: true },
      })
    );
    expect(consultarModelo).toHaveBeenCalledTimes(1);
    expect(data.respuesta).toBe('El plan PYME de MargenVivo inicia en ₡25,000 mensuales [1].');
    expect(data.citas).toEqual([
      {
        numero: 1,
        titulo: 'Planes y precios MargenVivo',
        categoria_doc: 'Producto',
      },
    ]);
  });

  test('responde "Esa información no está disponible aquí" sin llamar al modelo cuando no hay fragmentos relevantes', async () => {
    const { status, data } = await postChat({
      pregunta: '¿Cuál es el horario de la NASA en Marte?',
    });

    expect(status).toBe(200);
    expect(data).toEqual({
      respuesta: 'Esa información no está disponible aquí',
      citas: [],
    });
    expect(consultarModelo).not.toHaveBeenCalled();
  });

  test('rechaza preguntas mayores a 300 caracteres con 422 sin llamar al modelo', async () => {
    const preguntaLarga = 'a'.repeat(301);
    const { status, data } = await postChat({ pregunta: preguntaLarga });

    expect(status).toBe(422);
    expect(data.error).toMatch(/300/);
    expect(consultarModelo).not.toHaveBeenCalled();
  });

  test('limita a 10 mensajes por minuto por IP guardando la IP como hash SHA-256 y devuelve 429 al excederlo', async () => {
    const ipCliente = '201.198.45.12';
    const hashEsperado = hashearIp(ipCliente);

    for (let i = 0; i < 10; i += 1) {
      const res = await postChat({ pregunta: '¿Qué precio tiene el plan PYME?' }, ipCliente);
      expect(res.status).toBe(200);
    }

    const keysGuardadas = Array.from(_registroRateLimit.keys());
    expect(keysGuardadas).toEqual([hashEsperado]);
    expect(keysGuardadas[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(keysGuardadas.includes(ipCliente)).toBe(false);

    const excedido = await postChat({ pregunta: '¿Qué precio tiene el plan PYME?' }, ipCliente);
    expect(excedido.status).toBe(429);
    expect(excedido.data.error).toBe('Hiciste muchas preguntas, espera un minuto');
  });

  test('envía al modelo solo los últimos 6 mensajes de la sesión sin guardarlos en la base', async () => {
    const historial = Array.from({ length: 10 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `Mensaje de sesión ${idx + 1}`,
    }));

    const { status } = await postChat({
      pregunta: '¿Incluye facturación electrónica el plan PYME?',
      historial,
    });

    expect(status).toBe(200);
    expect(consultarModelo).toHaveBeenCalledTimes(1);

    const llamadaModelo = consultarModelo.mock.calls[0][0];
    expect(llamadaModelo.historial).toHaveLength(6);
    expect(llamadaModelo.historial[0].content).toBe('Mensaje de sesión 5');
    expect(llamadaModelo.historial[5].content).toBe('Mensaje de sesión 10');
    expect(BitacoraAgenteIA.create).not.toHaveBeenCalled();
  });
});
