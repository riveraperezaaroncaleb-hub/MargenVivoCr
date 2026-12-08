'use strict';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('../../models', () => ({ BitacoraAgenteIA: { create: jest.fn(), findAll: jest.fn() } }));

const axios = require('axios');
const { BitacoraAgenteIA } = require('../../models');
const {
  resumenSeguro,
  obtenerConfiguracionModelo,
  cargarMemoriaAgente,
  consultarModelo,
} = require('../../services/agents/shared/iaModeloService');

const VARIABLES = ['IA_PROVIDER', 'IA_TIMEOUT_MS', 'IA_MAX_TOKENS', 'IA_THINKING', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'OPENAI_MODEL', 'DEEPSEEK_API_KEY', 'DEEPSEEK_BASE_URL', 'DEEPSEEK_MODEL'];
let original;

beforeEach(() => {
  original = {};
  VARIABLES.forEach((v) => {
    original[v] = process.env[v];
    delete process.env[v];
  });
  process.env.OPENAI_API_KEY = 'clave-de-prueba';
  axios.post.mockReset();
});

afterEach(() => {
  VARIABLES.forEach((v) => {
    if (original[v] === undefined) delete process.env[v];
    else process.env[v] = original[v];
  });
});

describe('consultarModelo: timeout por defecto', () => {
  it('usa 8000 ms cuando IA_TIMEOUT_MS no está definido', async () => {
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: 'ok' } }] } });

    await consultarModelo({ sistema: 's', usuario: 'u' });

    expect(axios.post.mock.calls[0][2].timeout).toBe(8000);
  });

  it('respeta IA_TIMEOUT_MS cuando sí está definido', async () => {
    process.env.IA_TIMEOUT_MS = '3000';
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: 'ok' } }] } });

    await consultarModelo({ sistema: 's', usuario: 'u' });

    expect(axios.post.mock.calls[0][2].timeout).toBe(3000);
  });
});

describe('consultarModelo: resultados y errores', () => {
  it('devuelve texto, tokens y proveedor en una respuesta correcta', async () => {
    axios.post.mockResolvedValue({
      data: { choices: [{ message: { content: '  respuesta  ' } }], usage: { total_tokens: 42 } },
    });

    const r = await consultarModelo({ sistema: 's', usuario: 'u' });

    expect(r).toEqual({ texto: 'respuesta', tokens: 42, proveedor: 'openai:gpt-4o-mini', parcial: false });
  });

  it('lanza 503 IA_API_KEY_FALTANTE sin llamar al proveedor', async () => {
    delete process.env.OPENAI_API_KEY;

    await expect(consultarModelo({ sistema: 's', usuario: 'u' })).rejects.toMatchObject({
      code: 'IA_API_KEY_FALTANTE',
      status: 503,
    });
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('lanza IA_RESPUESTA_VACIA cuando el proveedor no devuelve contenido', async () => {
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: '   ' } }] } });

    await expect(consultarModelo({ sistema: 's', usuario: 'u' })).rejects.toMatchObject({
      code: 'IA_RESPUESTA_VACIA',
      status: 502,
    });
  });

  it('convierte un ECONNABORTED en IA_TIMEOUT con estado 504', async () => {
    axios.post.mockRejectedValue(Object.assign(new Error('timeout of 8000ms exceeded'), { code: 'ECONNABORTED' }));

    await expect(consultarModelo({ sistema: 's', usuario: 'u' })).rejects.toMatchObject({
      code: 'IA_TIMEOUT',
      status: 504,
    });
  });

  it('propaga el estado HTTP del proveedor en errores no-timeout', async () => {
    axios.post.mockRejectedValue(
      Object.assign(new Error('Request failed'), {
        response: { status: 429, data: { error: { message: 'rate limit' } } },
      })
    );

    await expect(consultarModelo({ sistema: 's', usuario: 'u' })).rejects.toMatchObject({
      code: 'IA_PROVEEDOR_ERROR',
      status: 429,
    });
  });
});

describe('obtenerConfiguracionModelo', () => {
  it('usa DeepSeek cuando IA_PROVIDER=deepseek', () => {
    process.env.IA_PROVIDER = 'deepseek';
    process.env.DEEPSEEK_API_KEY = 'x';

    const c = obtenerConfiguracionModelo();

    expect(c).toMatchObject({ etiqueta: 'deepseek', modelo: 'deepseek-chat', esDeepSeek: true });
    expect(c.baseUrl).toBe('https://api.deepseek.com');
  });
});

describe('resumenSeguro', () => {
  it('trunca textos mayores a 4000 caracteres', () => {
    const largo = 'a'.repeat(5000);
    const r = resumenSeguro(largo);
    expect(r.endsWith('...')).toBe(true);
    expect(r.length).toBe(4003);
  });

  it('serializa objetos no textuales', () => {
    expect(resumenSeguro({ a: 1 })).toContain('"a"');
  });
});

describe('memoria persistente de agentes', () => {
  it('cargarMemoriaAgente recupera turnos cronológicos aislados por empresa, usuario y agente', async () => {
    BitacoraAgenteIA.findAll.mockResolvedValue([
      {
        resumen_entrada: '{"consulta":"segunda"}',
        resumen_salida: JSON.stringify({ diagnostico: 'Segunda respuesta' }),
      },
      {
        resumen_entrada: '{"consulta":"primera"}',
        resumen_salida: JSON.stringify({ diagnostico: 'Primera respuesta' }),
      },
    ]);

    const historial = await cargarMemoriaAgente({ id_empresa: 1, id_usuario: 7, numero_agente: 2, limite: 4 });

    expect(BitacoraAgenteIA.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id_empresa: 1,
          id_usuario: 7,
          numero_agente: 2,
          estado_ejecucion: ['EXITOSA', 'PARCIAL'],
        },
        limit: 4,
      })
    );
    expect(historial).toEqual([
      { role: 'user', content: '{"consulta":"primera"}' },
      { role: 'assistant', content: 'Primera respuesta' },
      { role: 'user', content: '{"consulta":"segunda"}' },
      { role: 'assistant', content: 'Segunda respuesta' },
    ]);
  });

  it('consultarModelo inyecta el historial de memoria antes de la pregunta actual', async () => {
    axios.post.mockResolvedValue({ data: { choices: [{ message: { content: 'listo' } }] } });

    await consultarModelo({
      sistema: 'sys',
      usuario: 'pregunta actual',
      historial: [
        { role: 'user', content: 'turno previo' },
        { role: 'assistant', content: 'respuesta previa' },
      ],
    });

    expect(axios.post.mock.calls[0][1].messages).toEqual([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'turno previo' },
      { role: 'assistant', content: 'respuesta previa' },
      { role: 'user', content: 'pregunta actual' },
    ]);
  });
});
