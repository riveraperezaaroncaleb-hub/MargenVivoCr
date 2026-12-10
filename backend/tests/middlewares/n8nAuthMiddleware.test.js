'use strict';

jest.mock('../../utils/auditLogger', () => ({ logAccess: jest.fn().mockResolvedValue(undefined) }));

const { authenticateN8n, calcularFirma } = require('../../middlewares/n8nAuthMiddleware');
const { crearRes } = require('../helpers/mockHttp');

const SECRETO = 'secreto-de-prueba-suficientemente-largo';

function ahoraSegundos() {
  return Math.floor(Date.now() / 1000);
}

function crearReq({ body = {}, rawBody = '', firma, timestamp } = {}) {
  const cabeceras = {
    'x-n8n-signature': firma,
    'x-timestamp': timestamp,
  };
  return {
    body,
    rawBody,
    originalUrl: '/api/webhooks/n8n/facturas',
    ip: '127.0.0.1',
    get: (nombre) => cabeceras[String(nombre).toLowerCase()],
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
  const timestamp = String(ahoraSegundos());
  const { res, siguiente } = await ejecutar(
    crearReq({ rawBody, firma: 'sha256=firma-inventada', timestamp })
  );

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
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const timestamp = String(ahoraSegundos());

  const sinFirma = await ejecutar(crearReq({ rawBody: '{}', timestamp }));
  const firmaIncorrecta = await ejecutar(crearReq({ rawBody: '{}', firma: 'sha256=0000', timestamp }));

  expect(sinFirma.siguiente).toBe(false);
  expect(sinFirma.res.codigo).toBe(401);
  expect(firmaIncorrecta.siguiente).toBe(false);
  expect(firmaIncorrecta.res.codigo).toBe(401);
});

test('con secreto y firma HMAC correcta dentro de la ventana permite continuar', async () => {
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const body = { workflow_codigo: 'WF-01' };
  const rawBody = JSON.stringify(body);
  const timestamp = String(ahoraSegundos());

  const req = crearReq({ body, rawBody, firma: calcularFirma(rawBody, SECRETO, timestamp), timestamp });
  const { res, siguiente } = await ejecutar(req);

  expect(siguiente).toBe(true);
  expect(res.codigo).toBeUndefined();
  expect(req.n8n).toEqual({ autenticado: true, workflow_codigo: 'WF-01' });
});

test('rechaza una petición con timestamp vencido (más de 5 minutos), aunque la firma sea válida', async () => {
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const rawBody = JSON.stringify({ workflow_codigo: 'WF-02' });
  const vencido = String(ahoraSegundos() - 5 * 60 - 1);

  const { res, siguiente } = await ejecutar(
    crearReq({ rawBody, firma: calcularFirma(rawBody, SECRETO, vencido), timestamp: vencido })
  );

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
  expect(res.cuerpo).toEqual({
    error: 'Petición vencida: X-Timestamp fuera de la ventana de 5 minutos',
  });
});

test('rechaza un timestamp futuro fuera de la ventana de 5 minutos', async () => {
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const rawBody = JSON.stringify({ workflow_codigo: 'WF-02' });
  const futuro = String(ahoraSegundos() + 5 * 60 + 60);

  const { res, siguiente } = await ejecutar(
    crearReq({ rawBody, firma: calcularFirma(rawBody, SECRETO, futuro), timestamp: futuro })
  );

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
});

test('rechaza una petición sin X-Timestamp', async () => {
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const rawBody = JSON.stringify({ workflow_codigo: 'WF-01' });

  const { res, siguiente } = await ejecutar(
    crearReq({ rawBody, firma: calcularFirma(rawBody, SECRETO, '') })
  );

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
  expect(res.cuerpo).toEqual({ error: 'X-Timestamp requerido o inválido' });
});

test('rechaza una firma calculada con un timestamp distinto al enviado (el timestamp está firmado)', async () => {
  process.env.N8N_WEBHOOK_SECRET = SECRETO;
  const rawBody = JSON.stringify({ workflow_codigo: 'WF-01' });
  const firmadoCon = String(ahoraSegundos());
  const enviadoCon = String(ahoraSegundos() - 10);

  const { res, siguiente } = await ejecutar(
    crearReq({ rawBody, firma: calcularFirma(rawBody, SECRETO, firmadoCon), timestamp: enviadoCon })
  );

  expect(siguiente).toBe(false);
  expect(res.codigo).toBe(401);
});
