'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { analizarFactura } = require('../services/agents/ag01FacturaService');
const { obtenerConfiguracionModelo } = require('../services/agents/shared/iaModeloService');
const { calcularFirma, verificarFirma } = require('../middlewares/n8nAuthMiddleware');
const { verifyCsrfToken } = require('../middlewares/csrfMiddleware');

const facturaOcr = [
  'Factura: F-001-2345',
  'Emisor: Distribuidora Central S.A.',
  'Cédula: 3-101-123456',
  'Fecha: 2026-12-01',
  '1 Teclado mecánico 2 x ₡15000 ₡30000',
  'IVA: ₡3900',
  'Total: ₡33900',
  'Cuenta CR05015202001026284066',
].join('\n');

const facturaXml = `<?xml version="1.0"?>
<FacturaElectronica>
  <NombreEmisor>Proveedor Ejemplo CR</NombreEmisor>
  <IdentificacionEmisor>3-101-999999</IdentificacionEmisor>
  <FechaEmision>2026-12-01</FechaEmision>
  <NumeroFactura>XML-77</NumeroFactura>
  <LineaDetalle><Descripcion>Servicio de mantenimiento</Descripcion><Cantidad>1</Cantidad><PrecioUnitario>5000</PrecioUnitario><SubTotal>5000</SubTotal></LineaDetalle>
  <TotalImpuesto>650</TotalImpuesto>
  <TotalComprobante>5650</TotalComprobante>
</FacturaElectronica>`;

test('AG-01 enmascara IBAN y extrae campos de texto OCR', () => {
  const { datos, fallback } = analizarFactura({ texto_factura: facturaOcr });
  const serializado = JSON.stringify({ datos, fallback });

  assert.equal(serializado.includes('CR05015202001026284066'), false);
  assert.equal(datos.emisor, 'Distribuidora Central S.A.');
  assert.equal(datos.identificacion_emisor, '3-101-123456');
  assert.equal(datos.fecha_emision, '2026-12-01');
  assert.equal(datos.numero_factura, 'F-001-2345');
  assert.equal(datos.total, 33900);
  assert.equal(datos.impuestos, 3900);
  assert.equal(datos.lineas.length, 1);
  assert.equal(datos.lineas[0].descripcion, 'Teclado mecánico');
});

test('AG-01 extrae líneas e impuestos desde XML de factura', () => {
  const { datos } = analizarFactura({ texto_factura: facturaXml, tipo_mime: 'application/xml' });
  assert.equal(datos.formato_origen, 'XML');
  assert.equal(datos.emisor, 'Proveedor Ejemplo CR');
  assert.equal(datos.numero_factura, 'XML-77');
  assert.equal(datos.total, 5650);
  assert.equal(datos.impuestos, 650);
  assert.equal(datos.lineas.length, 1);
});

test('la firma HMAC del webhook es verificable y rechaza modificaciones', () => {
  const secreto = 'secreto-de-prueba-no-produccion';
  const cuerpo = JSON.stringify({ id_empresa: 1, texto_factura: facturaOcr });
  const firma = calcularFirma(cuerpo, secreto);

  assert.equal(verificarFirma(cuerpo, firma, secreto), true);
  assert.equal(verificarFirma(`${cuerpo} `, firma, secreto), false);
  assert.equal(verificarFirma(cuerpo, 'sha256=invalido', secreto), false);
});

test('el proveedor deepseek usa base_url y modelo vigentes', () => {
  const anterior = {
    IA_PROVIDER: process.env.IA_PROVIDER,
    DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };

  process.env.IA_PROVIDER = 'deepseek';
  process.env.DEEPSEEK_API_KEY = '';
  process.env.OPENAI_API_KEY = 'clave-de-prueba';
  process.env.DEEPSEEK_BASE_URL = '';
  process.env.OPENAI_BASE_URL = 'https://api.deepseek.com';
  process.env.DEEPSEEK_MODEL = '';
  process.env.OPENAI_MODEL = 'deepseek-flash';

  const config = obtenerConfiguracionModelo();

  assert.equal(config.etiqueta, 'deepseek');
  assert.equal(config.baseUrl, 'https://api.deepseek.com');
  assert.equal(config.modelo, 'deepseek-flash');
  assert.equal(config.apiKey, 'clave-de-prueba');
  assert.equal(config.esDeepSeek, true);

  for (const [clave, valor] of Object.entries(anterior)) {
    if (valor === undefined) delete process.env[clave];
    else process.env[clave] = valor;
  }
});

test('CSRF exime únicamente la ruta de webhooks n8n', async () => {
  let siguiente = false;
  const req = { method: 'POST', path: '/api/webhooks/n8n/facturas', cookies: {}, get: () => null };
  const res = { status: () => res, json: () => res };

  await verifyCsrfToken(req, res, () => {
    siguiente = true;
  });
  assert.equal(siguiente, true);

  const reqApp = { method: 'POST', path: '/api/agentes-ia/1/ejecutar', cookies: {}, get: () => null };
  let status = null;
  const resApp = {
    status: (codigo) => {
      status = codigo;
      return resApp;
    },
    json: () => resApp,
  };
  await verifyCsrfToken(reqApp, resApp, () => {
    throw new Error('No debería autorizar una ruta normal sin CSRF');
  });
  assert.equal(status, 403);
});

test('WF-01 usa IMAP/webhook, firma HMAC y no versiona credenciales', () => {
  const ruta = path.join(__dirname, '..', 'n8n', 'workflows', 'WF-01-ingesta-facturas.json');
  const workflow = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const tipos = workflow.nodes.map((nodo) => nodo.type);
  const texto = JSON.stringify(workflow);

  assert.equal(workflow.workflow_codigo, 'WF-01');
  assert.ok(tipos.includes('n8n-nodes-base.emailReadImap'));
  assert.ok(tipos.includes('n8n-nodes-base.webhook'));
  assert.ok(texto.includes('/api/webhooks/n8n/facturas'));
  assert.ok(texto.includes('X-N8N-Signature'));
  assert.equal(texto.includes('BACKEND_BEARER_TOKEN'), false);
  assert.ok(workflow.documentacion.problema_negocio.length > 20);
});
