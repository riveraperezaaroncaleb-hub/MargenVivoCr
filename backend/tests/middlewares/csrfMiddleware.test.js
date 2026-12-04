'use strict';

const { issueCsrfToken, verifyCsrfToken } = require('../../middlewares/csrfMiddleware');
const { crearRes } = require('../helpers/mockHttp');

function crearReq({ method = 'POST', path = '/api/ventas', cookies = {}, csrfHeader } = {}) {
  return {
    method,
    path,
    cookies,
    get: (nombre) => (String(nombre).toLowerCase() === 'x-csrf-token' ? csrfHeader : undefined),
  };
}

function ejecutar(req) {
  const res = crearRes();
  let siguiente = false;
  verifyCsrfToken(req, res, () => {
    siguiente = true;
  });
  return { res, siguiente };
}

afterEach(() => {
  delete process.env.COOKIE_SECURE;
  delete process.env.NODE_ENV;
});

describe('verifyCsrfToken', () => {
  test('permite métodos seguros sin token', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const { siguiente } = ejecutar(crearReq({ method }));
      expect(siguiente).toBe(true);
    }
  });

  test('permite webhooks n8n autenticados por firma HMAC', () => {
    const { siguiente } = ejecutar(crearReq({ path: '/api/webhooks/n8n/facturas' }));
    expect(siguiente).toBe(true);
  });

  test('rechaza POST sin cookie o sin cabecera CSRF', () => {
    const sinCookie = ejecutar(crearReq({ csrfHeader: 'abc' }));
    expect(sinCookie.siguiente).toBe(false);
    expect(sinCookie.res.codigo).toBe(403);

    const sinHeader = ejecutar(crearReq({ cookies: { csrf_token: 'abc' } }));
    expect(sinHeader.siguiente).toBe(false);
    expect(sinHeader.res.codigo).toBe(403);
  });

  test('rechaza tokens de distinta longitud', () => {
    const { res, siguiente } = ejecutar(
      crearReq({ cookies: { csrf_token: 'corto' }, csrfHeader: 'mucho-mas-largo' })
    );
    expect(siguiente).toBe(false);
    expect(res.codigo).toBe(403);
  });

  test('rechaza tokens de igual longitud pero distintos', () => {
    const { res, siguiente } = ejecutar(
      crearReq({ cookies: { csrf_token: 'aaaa' }, csrfHeader: 'bbbb' })
    );
    expect(siguiente).toBe(false);
    expect(res.codigo).toBe(403);
    expect(res.cuerpo).toEqual({ error: 'Token CSRF inválido' });
  });

  test('acepta cookie y cabecera con el mismo token', () => {
    const token = 'a'.repeat(64);
    const { siguiente } = ejecutar(crearReq({ cookies: { csrf_token: token }, csrfHeader: token }));
    expect(siguiente).toBe(true);
  });
});

describe('issueCsrfToken', () => {
  test('emite un token aleatorio y lo entrega en cookie HttpOnly y en el cuerpo', () => {
    const res = crearRes();
    issueCsrfToken({}, res);

    expect(res.codigo).toBe(200);
    expect(res.cuerpo.csrfToken).toMatch(/^[a-f0-9]{64}$/);
    expect(res.cookie).toHaveBeenCalledWith(
      'csrf_token',
      res.cuerpo.csrfToken,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
        secure: false,
      })
    );
  });

  test('marca la cookie Secure en producción', () => {
    process.env.NODE_ENV = 'production';
    const res = crearRes();
    issueCsrfToken({}, res);

    expect(res.cookie.mock.calls[0][2]).toEqual(expect.objectContaining({ secure: true }));
  });
});
