'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { AG07, calcularVariacionCpp } = require('../services/agents/ag07MargenesService');
const { generarHashProbatorio } = require('../services/gobernanzaService');
const router = require('../routes/n8nWebhook.routes');

function leerWorkflow(nombre) {
  const ruta = path.join(__dirname, '..', 'n8n', 'workflows', nombre);
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

test('WF-02 usa cron 07:30, firma HMAC y no versiona credenciales', () => {
  const workflow = leerWorkflow('WF-02-resumen-ejecutivo.json');
  const tipos = workflow.nodes.map((nodo) => nodo.type);
  const texto = JSON.stringify(workflow);

  assert.equal(workflow.workflow_codigo, 'WF-02');
  assert.ok(tipos.includes('n8n-nodes-base.scheduleTrigger'));
  assert.ok(texto.includes('30 7 * * *'));
  assert.ok(texto.includes('/api/webhooks/n8n/resumen-ejecutivo'));
  assert.ok(texto.includes('X-N8N-Signature'));
  assert.ok(workflow.documentacion.agentes.includes('AG-07'));
  assert.ok(workflow.documentacion.problema_negocio.length > 20);
  assert.equal(texto.includes('BACKEND_BEARER_TOKEN'), false);
});

test('WF-03 enruta onboarding y baja con doble verificación', () => {
  const workflow = leerWorkflow('WF-03-gobernanza-datos.json');
  const tipos = workflow.nodes.map((nodo) => nodo.type);
  const texto = JSON.stringify(workflow);

  assert.equal(workflow.workflow_codigo, 'WF-03');
  assert.ok(tipos.includes('n8n-nodes-base.webhook'));
  assert.ok(tipos.includes('n8n-nodes-base.if'));
  assert.ok(texto.includes('wf03-gobernanza'));
  assert.ok(texto.includes('/api/webhooks/n8n/gobernanza/onboarding'));
  assert.ok(texto.includes('/api/webhooks/n8n/gobernanza/baja'));
  assert.ok(texto.includes('ANONIMIZAR'));
  assert.ok(texto.includes('X-N8N-Signature'));
  assert.equal(texto.includes('BACKEND_BEARER_TOKEN'), false);
});

test('AG-07 calcula variaciones de CPP y expone metadatos no chatbot', () => {
  assert.equal(AG07.codigo, 'AG-07');
  assert.equal(AG07.es_chatbot, false);
  assert.equal(calcularVariacionCpp([100, 110]), 10);
  assert.equal(calcularVariacionCpp([200, 180]), -10);
  assert.equal(calcularVariacionCpp([0, 0]), 0);
  assert.equal(calcularVariacionCpp([100]), 0);
});

test('el hash probatorio de consentimiento es determinista y sensible a cambios', () => {
  const fecha = new Date('2026-12-01T12:00:00.000Z');
  const base = {
    id_usuario: 7,
    version_terminos: 'v1.0',
    version_privacidad: 'v1.0-Ley8968',
    acepto_terminos: true,
    acepto_privacidad: true,
    fecha_aceptacion: fecha,
    ip_registro: '127.0.0.1',
  };

  const primero = generarHashProbatorio(base);
  const segundo = generarHashProbatorio({ ...base });
  const distinto = generarHashProbatorio({ ...base, ip_registro: '10.0.0.1' });

  assert.match(primero, /^[a-f0-9]{64}$/);
  assert.equal(primero, segundo);
  assert.notEqual(primero, distinto);
});

test('los webhooks WF-02 y WF-03 exigen firma HMAC antes del controlador', () => {
  const rutas = router.stack
    .filter((capa) => capa.route)
    .map((capa) => ({ path: capa.route.path, capas: capa.route.stack.length }));

  const esperadas = [
    '/facturas',
    '/resumen-ejecutivo',
    '/gobernanza/onboarding',
    '/gobernanza/baja',
  ];
  for (const ruta of esperadas) {
    const encontrada = rutas.find((item) => item.path === ruta);
    assert.ok(encontrada, `Falta la ruta ${ruta}`);
    assert.equal(encontrada.capas, 2);
  }
});
