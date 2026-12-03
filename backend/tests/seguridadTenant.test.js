'use strict';

const assert = require('node:assert/strict');
const { puedeAccederSolicitud } = require('../controllers/solicitudEliminacionDatosController');

const solicitudDe = (idUsuario, idEmpresa) => ({
  id_usuario: idUsuario,
  usuario: { id_usuario: idUsuario, id_empresa: idEmpresa },
});

const usuarioReq = (id, idEmpresa, roles) => ({ user: { id_usuario: id, id_empresa: idEmpresa, roles } });

test('Administrador NO accede a solicitudes de otra empresa', () => {
  const admin = usuarioReq(1, 1, ['Administrador']);
  assert.equal(puedeAccederSolicitud(admin, solicitudDe(9, 2)), false);
});

test('Administrador accede a solicitudes de su propia empresa', () => {
  const admin = usuarioReq(1, 1, ['Administrador']);
  assert.equal(puedeAccederSolicitud(admin, solicitudDe(9, 1)), true);
});

test('Auditor ve todas las solicitudes de su empresa, pero no las de otra', () => {
  const auditor = usuarioReq(5, 1, ['Auditor']);
  assert.equal(puedeAccederSolicitud(auditor, solicitudDe(9, 1)), true);
  assert.equal(puedeAccederSolicitud(auditor, solicitudDe(9, 2)), false);
});

test('Colaborador solo ve su propia solicitud dentro de su empresa', () => {
  const colaborador = usuarioReq(7, 1, ['Colaborador']);
  assert.equal(puedeAccederSolicitud(colaborador, solicitudDe(7, 1)), true);
  assert.equal(puedeAccederSolicitud(colaborador, solicitudDe(8, 1)), false);
  assert.equal(puedeAccederSolicitud(colaborador, solicitudDe(7, 2)), false);
});

test('una solicitud sin usuario asociado se deniega', () => {
  const admin = usuarioReq(1, 1, ['Administrador']);
  assert.equal(puedeAccederSolicitud(admin, { id_usuario: 3, usuario: null }), false);
});

test('sin sesión no hay acceso', () => {
  assert.equal(puedeAccederSolicitud({}, solicitudDe(1, 1)), false);
});
