'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ctrl = require('../controllers/ejecucionN8nController');

function crearRes() {
  const res = {};
  res.status = (codigo) => {
    res.codigo = codigo;
    return res;
  };
  res.json = (cuerpo) => {
    res.cuerpo = cuerpo;
    return res;
  };
  return res;
}

test('los 3 workflows n8n son importables como JSON', () => {
  const res = crearRes();
  ctrl.listarWorkflows({}, res);
  assert.equal(res.codigo, 200);
  assert.equal(res.cuerpo.length, 3);
  assert.deepEqual(
    res.cuerpo.map((workflow) => workflow.workflow_codigo),
    ['WF-01', 'WF-02', 'WF-03']
  );
  assert.ok(res.cuerpo.every((workflow) => Array.isArray(workflow.nodes)));
});

test('obtenerWorkflow devuelve 404 para código desconocido', () => {
  const res = crearRes();
  ctrl.obtenerWorkflow({ params: { codigo: 'WF-99' } }, res);
  assert.equal(res.codigo, 404);
});
