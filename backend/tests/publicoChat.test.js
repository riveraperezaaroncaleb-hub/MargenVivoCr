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

describe('POST /api/publico/chat (Foxi MargenVivo)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    limpiarVentanasRateLimit();
  });

  test('responde con tope de 300 tokens y nombre de agente Foxi MargenVivo', async () => {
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
    expect(res.body.agente).toBe('Foxi MargenVivo');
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

  test('responde con conocimiento local si falta la API key de IA', async () => {
    const err = new Error('Falta API key');
    err.status = 503;
    err.code = 'IA_API_KEY_FALTANTE';
    consultarModelo.mockRejectedValue(err);
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-503', pregunta: '¿Tienen app?' });
    expect(res.status).toBe(200);
    expect(res.body.agente).toBe('Foxi MargenVivo');
    expect(res.body.respuesta).toMatch(/APK|PWA|aplicación/i);
    expect(res.body.proveedor).toBe('local:conocimiento-margenvivo');
    expect(res.body.presupuestoAgotado).toBe(false);
  });

  test('usa el respaldo local ante un error del proveedor de IA', async () => {
    const err = new Error('Proveedor caído');
    err.status = 502;
    err.code = 'IA_PROVEEDOR_ERROR';
    consultarModelo.mockRejectedValue(err);
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const res = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-respaldo', pregunta: '¿Cómo funciona el inventario CPP?' });
    expect(res.status).toBe(200);
    expect(res.body.respuesta).toMatch(/Costo Promedio Ponderado|CPP/i);
    expect(res.body.proveedor).toBe('local:conocimiento-margenvivo');
  });

  test('el respaldo local responde en inglés y limita temas ajenos a MargenVivo', async () => {
    const err = new Error('Falta API key');
    err.status = 503;
    err.code = 'IA_API_KEY_FALTANTE';
    consultarModelo.mockRejectedValue(err);
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const ingles = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-en', pregunta: 'What is MargenVivo?' });
    expect(ingles.status).toBe(200);
    expect(ingles.body.respuesta).toMatch(/small and medium businesses/i);

    const ajeno = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-ajeno', pregunta: 'Receta de gallo pinto' });
    expect(ajeno.status).toBe(200);
    expect(ajeno.body.respuesta).toMatch(/Solo puedo ayudarte con dudas sobre el sistema MargenVivo/i);
  });

  test('se presenta como Foxi y reconoce su nombre en el saludo', async () => {
    const err = new Error('Falta API key');
    err.status = 503;
    err.code = 'IA_API_KEY_FALTANTE';
    consultarModelo.mockRejectedValue(err);
    const { agent, csrfToken } = await crearAgenteConCsrf();

    const saludo = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-foxi', pregunta: 'Hola Foxi' });
    expect(saludo.status).toBe(200);
    expect(saludo.body.agente).toBe('Foxi MargenVivo');
    expect(saludo.body.respuesta).toMatch(/Soy Foxi, el zorro de MargenVivo/);

    const identidad = await agent
      .post('/api/publico/chat')
      .set('X-CSRF-Token', csrfToken)
      .send({ sesionId: 'ses-foxi', pregunta: '¿Cómo te llamas?' });
    expect(identidad.status).toBe(200);
    expect(identidad.body.respuesta).toMatch(/Soy Foxi/);
  });
});
