'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { listarAgentes } = require('../services/agenteIaService');

test('el catálogo expone 4 agentes numerados', () => {
  const agentes = listarAgentes();
  assert.equal(agentes.length, 4);
  assert.deepEqual(
    agentes.map((agente) => agente.numero),
    [1, 2, 3, 4]
  );
  assert.ok(agentes.every((agente) => agente.nombre && agente.proposito));
});
