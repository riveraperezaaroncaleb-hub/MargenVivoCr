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

describe('POST /api/publico/chat (Zorro MargenVivo)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    limpiarVentanasRateLimit();
  });

  test('responde con tope de 300 tokens y nombre de agente Zorro MargenVivo', async () => {
    consultarModelo.mockResolvedValue({
      texto: 'MargenVivo controla tu margen por CABYS y tipo de cambio BCCR.',
      proveedor: 'deepseek:deepseek-chat',
    });
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({
        sesionId: 'ses-1',
        pregunta: '¿Qué hace MargenVivo?',
        historial: [{ rol: 'usuario', texto: 'Hola' }],
      });

    expect(res.status).toBe(200);
    expect(res.body.agente).toBe('Zorro MargenVivo');
    expect(res.body.preguntasRestantes).toBe(2);
    expect(res.body.presupuestoAgotado).toBe(false);
    expect(consultarModelo).toHaveBeenCalledWith(expect.objectContaining({ maxTokens: 300 }));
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

  test('aplica presupuesto de 3 preguntas cada 10 minutos sin llamar al modelo en la 4ta', async () => {
    consultarModelo.mockResolvedValue({ texto: 'Respuesta breve', proveedor: 'openai:gpt-4o-mini' });
    const { agent, csrfToken } = await crearAgenteConCsrf();

    for (let i = 0; i < 3; i += 1) {
      const ok = await agent
        .post('/api/publico/chat')
        .set('X-CSRF-Token', csrfToken)
        .send({ sesionId: 'ses-presupuesto', pregunta: `Pregunta ${i}` });
      expect(ok.status).toBe(200);
      expect(ok.body.presupuestoAgotado).toBe(false);
    }

    const cuarta = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-presupuesto', pregunta: 'Pregunta 4' });
    expect(cuarta.status).toBe(200);
    expect(cuarta.body.presupuestoAgotado).toBe(true);
    expect(cuarta.body.preguntasRestantes).toBe(0);
    expect(consultarModelo).toHaveBeenCalledTimes(3);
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
      .send({ sesionId: 'ses-503', pregunta: '¿Tienen app?' });
    expect(res.status).toBe(503);
    expect(res.body.codigo).toBe('IA_API_KEY_FALTANTE');
  });
});
