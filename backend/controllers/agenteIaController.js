'use strict';

const agenteIaService = require('../services/agenteIaService');
const { handleSequelizeError } = require('../utils/handleError');

exports.catalogo = (_req, res) => {
  return res.status(200).json(agenteIaService.listarAgentes());
};

exports.bitacora = async (req, res) => {
  try {
    const ejecuciones = await agenteIaService.listarBitacora({
      id_empresa: req.user.id_empresa,
      limite: req.query.limite,
    });
    return res.status(200).json(ejecuciones);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.ejecutarProcesosAutomaticos = async (req, res) => {
  const roles = (req.user.roles || [])
    .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
    .filter(Boolean);

  if (roles.length === 0 && req.user.rol) {
    roles.push(req.user.rol);
  }

  try {
    const resultado = await agenteIaService.ejecutarProcesosAutomaticos({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      roles,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.ejecutar = async (req, res) => {
  const numero = Number(req.params.numero);
  if (!Number.isInteger(numero)) {
    return res.status(400).json({ error: 'El número de agente debe ser un entero' });
  }

  const roles = (req.user.roles || [])
    .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
    .filter(Boolean);

  if (roles.length === 0 && req.user.rol) {
    roles.push(req.user.rol);
  }

  try {
    const resultado = await agenteIaService.ejecutarAgente({
      numero,
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      contexto: req.body && req.body.contexto ? req.body.contexto : {},
      roles,
    });

    if (resultado.estado_ejecucion === 'FALLIDA') {
      return res.status(resultado.codigo_http || 502).json({
        ...resultado,
        error: resultado.diagnostico || 'No fue posible ejecutar el agente',
      });
    }
    return res.status(200).json(resultado);
  } catch (err) {
    if (err.code === 'AGENTE_NO_ENCONTRADO') {
      return res.status(404).json({ error: 'Agente no encontrado' });
    }
    if (err.code === 'ROL_NO_AUTORIZADO') {
      return res.status(403).json({ error: 'Rol no autorizado para ejecutar este agente' });
    }
    return handleSequelizeError(res, err);
  }
};

exports.ejecutarProcesosAutomaticos = async (req, res) => {
  const roles = (req.user.roles || [])
    .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
    .filter(Boolean);

  if (roles.length === 0 && req.user.rol) {
    roles.push(req.user.rol);
  }

  try {
    const resultado = await agenteIaService.ejecutarProcesosAutomaticos({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      roles,
    });
    return res.status(200).json(resultado);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
