'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { enforceTenantIsolation, requireRoles } = require('../middlewares/authMiddleware');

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

function ejecutarMiddleware(mw, req) {
  const res = crearRes();
  let siguiente = false;
  mw(req, res, () => {
    siguiente = true;
  });
  return { res, siguiente };
}

test('enforceTenantIsolation permite a Administrador usar otra empresa', () => {
  const { siguiente } = ejecutarMiddleware(enforceTenantIsolation, {
    user: { id_usuario: 1, id_empresa: 1, roles: ['Administrador'] },
    body: { id_empresa: 99 },
    query: {},
    params: {},
  });
  assert.equal(siguiente, true);
});

test('enforceTenantIsolation permite la empresa propia', () => {
  const { siguiente } = ejecutarMiddleware(enforceTenantIsolation, {
    user: { id_usuario: 2, id_empresa: 7, roles: ['Colaborador'] },
    body: { id_empresa: 7 },
    query: {},
    params: {},
  });
  assert.equal(siguiente, true);
});

test('enforceTenantIsolation bloquea otra empresa', () => {
  const { res, siguiente } = ejecutarMiddleware(enforceTenantIsolation, {
    user: { id_usuario: 2, id_empresa: 7, roles: ['Colaborador'] },
    body: { id_empresa: 8 },
    query: {},
    params: {},
  });
  assert.equal(siguiente, false);
  assert.equal(res.codigo, 403);
});

test('requireRoles acepta roles canónicos en objects', () => {
  const { siguiente } = ejecutarMiddleware(requireRoles('Administrador', 'Auditor'), {
    user: { id_usuario: 1, id_empresa: 1, roles: [{ nombre_rol: 'Auditor' }] },
  });
  assert.equal(siguiente, true);
});
