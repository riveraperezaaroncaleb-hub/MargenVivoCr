'use strict';

/**
 * Objeto `res` de Express simulado para pruebas unitarias de controladores.
 * Guarda el código de estado y el cuerpo para poder hacer aserciones sobre ellos.
 */
function crearRes() {
  const res = {};
  res.status = jest.fn((codigo) => {
    res.codigo = codigo;
    return res;
  });
  res.json = jest.fn((cuerpo) => {
    res.cuerpo = cuerpo;
    return res;
  });
  res.cookie = jest.fn();
  res.clearCookie = jest.fn();
  return res;
}

/** Request simulado con el usuario ya autenticado (como lo deja authenticateJWT). */
function crearReq({ user, body = {}, params = {}, query = {} } = {}) {
  return {
    user,
    body,
    params,
    query,
    ip: '127.0.0.1',
    get: () => '',
    headers: {},
  };
}

module.exports = { crearRes, crearReq };
