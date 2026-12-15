'use strict';

const request = require('supertest');

jest.mock('../services/agents/shared/iaModeloService', () => ({
  consultarModelo: jest.fn(),
}));

const { consultarModelo } = require('../services/agents/shared/iaModeloService');
const { limpiarVentanasRateLimit } = require('../controllers/publicoChatController');
const app = require('../app');

async function crearAgenteConCsrf() {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf-token');
  return { agent, csrfToken: csrfRes.body.csrfToken };
}

describe('POST /api/publico/chat (Sofía landing)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    limpiarVentanasRateLimit();
  });

  test('responde con el mensaje del modelo y nombre de agente Sofía', async () => {
    consultarModelo.mockResolvedValue({
      texto: 'Hola, soy Sofía. MargenVivo controla tu margen por CABYS y tipo de cambio BCCR.',
      proveedor: 'deepseek:deepseek-chat',
    });
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({
        pregunta: '¿Qué hace MargenVivo?',
        historial: [{ rol: 'usuario', texto: 'Hola Sofía' }],
      });

    expect(res.status).toBe(200);
    expect(res.body.agente).toBe('Sofía');
    expect(res.body.respuesta).toContain('Sofía');
    expect(Array.isArray(res.body.citas)).toBe(true);
    expect(consultarModelo).toHaveBeenCalledTimes(1);
  });

  test('devuelve 400 si la pregunta está vacía sin llamar al modelo', async () => {
    const { agent, csrfToken } = await crearAgenteConCsrf();
    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ pregunta: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.codigo).toBe('PREGUNTA_VACIA');
    expect(consultarModelo).not.toHaveBeenCalled();
  });

  test('devuelve 422 si la pregunta supera 400 caracteres sin llamar al modelo', async () => {
    const { agent, csrfToken } = await crearAgenteConCsrf();
    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ pregunta: 'a'.repeat(401) });

    expect(res.status).toBe(422);
    expect(res.body.codigo).toBe('PREGUNTA_MUY_LARGA');
    expect(consultarModelo).not.toHaveBeenCalled();
  });

  test('devuelve 429 al superar el límite de 15 preguntas por minuto', async () => {
    consultarModelo.mockResolvedValue({ texto: 'Respuesta breve', proveedor: 'openai:gpt-4o-mini' });
    const { agent, csrfToken } = await crearAgenteConCsrf();

    for (let i = 0; i < 15; i += 1) {
      const ok = await agent
        .post('/api/publico/chat')
        .set('X-CSRF-Token', csrfToken)
        .send({ pregunta: `Pregunta ${i}` });
      expect(ok.status).toBe(200);
    }

    const bloqueado = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ pregunta: 'Pregunta 16' });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.codigo).toBe('RATE_LIMIT_CHAT_PUBLICO');
  });

  test('devuelve 503 controlado si falta la API key de IA', async () => {
    const err = new Error('Falta API key');
    err.status = 503;
    err.code = 'IA_API_KEY_FALTANTE';
    consultarModelo.mockRejectedValue(err);
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ pregunta: '¿Tienen app?' });
    expect(res.status).toBe(503);
    expect(res.body.codigo).toBe('IA_API_KEY_FALTANTE');
  });
});
