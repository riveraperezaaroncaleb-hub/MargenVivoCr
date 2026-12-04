'use strict';

jest.mock('../../utils/auditLogger', () => ({ logAccess: jest.fn().mockResolvedValue(undefined) }));

const { authenticateN8n, calcularFirma } = require('../../middlewares/n8nAuthMiddleware');
const { crearRes } = require('../helpers/mockHttp');

function crearReq({ body = {}, rawBody = '', firma } = {}) {
  return {
    body,
    rawBody,
    originalUrl: '/api/webhooks/n8n/facturas',
    ip: '127.0.0.1',
    get: (nombre) => (String(nombre).toLowerCase() === 'x-n8n-signature' ? firma : undefined),
  };
}

async function ejecutar(req) {
  const res = crearRes();
  let siguiente = false;
  await authenticateN8n(req, res, () => {
    siguiente = true;
  });
  return { res, siguiente };
}

beforeEach(() => {
  delete process.env.N8N_WEBHOOK_SECRET;
});

afterEach(() => {
  delete process.env.N8N_WEBHOOK_SECRET;
});

test('fail-closed: sin N8N_WEBHOOK_SECRET rechaza incluso una firma con formato válido', async () => {
  const rawBody = JSON.stringify({ id_empresa: 1, texto_factura: 'factura de prueba' });
  const { res, siguiente } = await ejecutar(crearReq({ rawBody, firma: 'sha256=firma-inventada' }));

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
  expect(res.cuerpo).toEqual({ error: 'Firma de webhook inválida o ausente' });
});

test('fail-closed: sin secreto y sin firma rechaza el webhook', async () => {
  const { res, siguiente } = await ejecutar(crearReq({ rawBody: '{}' }));

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
});

test('con secreto configurado, una firma ausente o incorrecta se rechaza', async () => {
  process.env.N8N_WEBHOOK_SECRET = 'secreto-de-prueba-suficientemente-largo';

  const sinFirma = await ejecutar(crearReq({ rawBody: '{}' }));
  const firmaIncorrecta = await ejecutar(crearReq({ rawBody: '{}', firma: 'sha256=0000' }));

  expect(sinFirma.siguiente).toBe(false);
  expect(sinFirma.res.codigo).toBe(401);
  expect(firmaIncorrecta.siguiente).toBe(false);
  expect(firmaIncorrecta.res.codigo).toBe(401);
});

test('con secreto y firma HMAC correcta permite continuar', async () => {
  const secreto = 'secreto-de-prueba-suficientemente-largo';
  process.env.N8N_WEBHOOK_SECRET = secreto;
  const body = { workflow_codigo: 'WF-01' };
  const rawBody = JSON.stringify(body);

  const req = crearReq({ body, rawBody, firma: calcularFirma(rawBody, secreto) });
  const { res, siguiente } = await ejecutar(req);

  expect(siguiente).toBe(true);
  expect(res.codigo).toBeUndefined();
  expect(req.n8n).toEqual({ autenticado: true, workflow_codigo: 'WF-01' });
});
