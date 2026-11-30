'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { handleSequelizeError } = require('../utils/handleError');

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

test('errores de validación Sequelize se mapean a 400', () => {
  const res = crearRes();
  handleSequelizeError(res, { name: 'SequelizeValidationError' });
  assert.equal(res.codigo, 400);
});

test('errores desconocidos no exponen detalles', () => {
  const res = crearRes();
  handleSequelizeError(res, { message: 'detalle sensible de la base de datos' });
  assert.equal(res.codigo, 500);
  assert.deepEqual(res.cuerpo, { error: 'Error interno del servidor' });
});
