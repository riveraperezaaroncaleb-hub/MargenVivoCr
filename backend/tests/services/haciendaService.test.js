'use strict';

jest.mock('axios');

const axios = require('axios');
const { consultarContribuyente } = require('../../services/haciendaService');

beforeEach(() => jest.clearAllMocks());

describe('haciendaService.consultarContribuyente', () => {
  test('valida la identificación limpiando espacios y guiones y devuelve datos tributarios', async () => {
    axios.get.mockResolvedValue({
      data: {
        nombre: 'ACME CR S.A.',
        situacion: { estado: 'Inscrito' },
        actividades: [{ descripcion: 'Comercio al por menor' }],
      },
    });

    const resultado = await consultarContribuyente('3-101-123456');

    expect(axios.get).toHaveBeenCalledWith(
      'https://api.hacienda.go.cr/fe/ae',
      expect.objectContaining({ params: { identificacion: '3101123456' }, timeout: 6000 })
    );
    expect(resultado).toEqual(
      expect.objectContaining({
        validado: true,
        validado_hacienda: true,
        identificacion: '3101123456',
        nombre_legal: 'ACME CR S.A.',
        estado_tributario: 'Inscrito',
        actividad_hacienda: 'Comercio al por menor',
      })
    );
  });

  test('no llama a Hacienda si la identificación tiene formato inválido', async () => {
    const resultado = await consultarContribuyente('123');

    expect(axios.get).not.toHaveBeenCalled();
    expect(resultado.validado).toBe(false);
    expect(resultado.mensaje).toMatch(/entre 9 y 12 dígitos/);
  });

  test('contribuyente inexistente (404) devuelve mensaje claro sin lanzar error', async () => {
    axios.get.mockRejectedValue({ response: { status: 404 } });

    const resultado = await consultarContribuyente('310112345');

    expect(resultado.validado).toBe(false);
    expect(resultado.mensaje).toBe('Contribuyente no encontrado en Hacienda CR');
  });

  test('timeout (ECONNABORTED) devuelve mensaje de espera agotada', async () => {
    axios.get.mockRejectedValue({ code: 'ECONNABORTED' });

    const resultado = await consultarContribuyente('310112345');

    expect(resultado.mensaje).toBe('Tiempo de espera agotado al consultar Hacienda CR');
  });

  test('error de red permite continuar el registro manualmente', async () => {
    axios.get.mockRejectedValue(new Error('ENOTFOUND'));

    const resultado = await consultarContribuyente('310112345');

    expect(resultado.validado).toBe(false);
    expect(resultado.mensaje).toMatch(/puede continuar manualmente/);
  });

  test('respuesta sin actividades no rompe la normalización', async () => {
    axios.get.mockResolvedValue({ data: { nombre: 'Sin actividad' } });

    const resultado = await consultarContribuyente('310112345');

    expect(resultado.validado).toBe(true);
    expect(resultado.actividad_hacienda).toBeNull();
    expect(resultado.estado_tributario).toBeNull();
  });
});
