'use strict';

const { PoliticaMargenCabys } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (!esAdmin(req)) where.id_empresa = Number(req.user.id_empresa);
    if (req.query.codigo_cabys_familia) where.codigo_cabys_familia = req.query.codigo_cabys_familia;
    if (req.query.activo !== undefined) where.activo = req.query.activo === 'true';

    const politicas = await PoliticaMargenCabys.findAll({ where, order: [['codigo_cabys_familia', 'ASC']] });
    return res.status(200).json(politicas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id);
    if (!politica) return res.status(404).json({ error: 'Política CABYS no encontrada' });

    if (!esAdmin(req) && Number(politica.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    return res.status(200).json(politica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const {
      id_empresa,
      codigo_cabys_familia,
      nombre_familia,
      margen_minimo_pct,
      margen_objetivo_pct,
      dias_runway_minimo,
      activo,
    } = req.body;

    const minima = Number(margen_minimo_pct);
    const objetivo = Number(margen_objetivo_pct);
    if (!codigo_cabys_familia || !nombre_familia || !Number.isFinite(minima) || !Number.isFinite(objetivo)) {
      return res.status(400).json({ error: 'Faltan campos obligatorios de la política CABYS' });
    }

    const empresaDestino = esAdmin(req) && id_empresa !== undefined ? Number(id_empresa) : Number(req.user.id_empresa);

    const politica = await PoliticaMargenCabys.create({
      id_empresa: empresaDestino,
      codigo_cabys_familia,
      nombre_familia,
      margen_minimo_pct: minima,
      margen_objetivo_pct: objetivo,
      dias_runway_minimo: dias_runway_minimo !== undefined ? Number(dias_runway_minimo) : 15,
      activo: activo !== undefined ? activo === true : true,
    });

    await logAccess({
      id_empresa: empresaDestino,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'POLITICA_CABYS_CREADA',
      req,
      detalle_cambio: { id_politica: politica.id_politica, codigo_cabys_familia },
    });

    return res.status(201).json(politica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id);
    if (!politica) return res.status(404).json({ error: 'Política CABYS no encontrada' });

    if (!esAdmin(req) && Number(politica.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    const payload = {};
    const campos = ['codigo_cabys_familia', 'nombre_familia', 'margen_minimo_pct', 'margen_objetivo_pct', 'dias_runway_minimo', 'activo'];
    for (const campo of campos) {
      if (req.body[campo] !== undefined) payload[campo] = req.body[campo];
    }
    if (payload.margen_minimo_pct !== undefined) payload.margen_minimo_pct = Number(payload.margen_minimo_pct);
    if (payload.margen_objetivo_pct !== undefined) payload.margen_objetivo_pct = Number(payload.margen_objetivo_pct);
    if (payload.dias_runway_minimo !== undefined) payload.dias_runway_minimo = Number(payload.dias_runway_minimo);

    await politica.update(payload);

    await logAccess({
      id_empresa: politica.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'POLITICA_CABYS_ACTUALIZADA',
      req,
      detalle_cambio: { id_politica: politica.id_politica, campos: Object.keys(payload) },
    });

    return res.status(200).json(politica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const politica = await PoliticaMargenCabys.findByPk(req.params.id);
    if (!politica) return res.status(404).json({ error: 'Política CABYS no encontrada' });

    if (!esAdmin(req) && Number(politica.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    await politica.destroy();

    await logAccess({
      id_empresa: politica.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'POLITICA_CABYS_ELIMINADA',
      req,
      detalle_cambio: { id_politica: politica.id_politica },
    });

    return res.status(200).json({ message: 'Política CABYS eliminada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
