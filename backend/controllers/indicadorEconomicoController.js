'use strict';

const { Op } = require('sequelize');
const { IndicadorEconomico, Empresa, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

exports.getAll = async (req, res) => {
  try {
    const where = {};

    if (esAdmin(req)) {
      if (req.query.id_empresa) where.id_empresa = Number(req.query.id_empresa);
    } else {
      where.id_empresa = { [Op.or]: [Number(req.user.id_empresa), null] };
    }

    if (req.query.fecha_referencia) where.fecha_referencia = req.query.fecha_referencia;

    const indicadores = await IndicadorEconomico.findAll({
      where,
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial'] },
        { model: Usuario, as: 'usuarioOverride', attributes: ['id_usuario', 'nombre_completo'] },
      ],
      order: [['fecha_referencia', 'DESC'], ['id_indicador', 'DESC']],
    });

    return res.status(200).json(indicadores);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id, {
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial'] },
        { model: Usuario, as: 'usuarioOverride', attributes: ['id_usuario', 'nombre_completo'] },
      ],
    });

    if (!indicador) return res.status(404).json({ error: 'Indicador no encontrado' });

    const accesible =
      esAdmin(req) ||
      indicador.id_empresa === null ||
      Number(indicador.id_empresa) === Number(req.user.id_empresa);

    if (!accesible) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    return res.status(200).json(indicador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { fecha_referencia, tipo_cambio_compra, tipo_cambio_venta } = req.body;
    const compra = Number(tipo_cambio_compra);
    const venta = Number(tipo_cambio_venta);

    if (!fecha_referencia || !Number.isFinite(compra) || !Number.isFinite(venta)) {
      return res.status(400).json({ error: 'fecha_referencia, tipo_cambio_compra y tipo_cambio_venta son obligatorios' });
    }

    const esOverride = req.body.es_override_manual === true;
    const id_empresa = esAdmin(req) && req.body.id_empresa !== undefined
      ? req.body.id_empresa === null
        ? null
        : Number(req.body.id_empresa)
      : Number(req.user.id_empresa);

    const indicador = await IndicadorEconomico.create({
      id_empresa,
      fuente: req.body.fuente || 'BCCR',
      fecha_referencia,
      tipo_cambio_compra: compra,
      tipo_cambio_venta: venta,
      es_override_manual: esOverride,
      id_usuario_override: esOverride ? Number(req.user.id_usuario) : null,
      justificacion_override: esOverride ? req.body.justificacion_override || null : null,
      estado_sincronizacion: esOverride ? 'MANUAL' : req.body.estado_sincronizacion || 'SINCRONIZADO',
      consultado_en: new Date(),
    });

    await logAccess({
      id_empresa: indicador.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'INDICADOR_CREADO',
      req,
      detalle_cambio: { id_indicador: indicador.id_indicador, fecha_referencia: indicador.fecha_referencia },
    });

    return res.status(201).json(indicador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id);
    if (!indicador) return res.status(404).json({ error: 'Indicador no encontrado' });

    if (!esAdmin(req) && Number(indicador.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    const payload = {};
    const { fecha_referencia, tipo_cambio_compra, tipo_cambio_venta, fuente, justificacion_override, estado_sincronizacion } = req.body;

    if (fecha_referencia !== undefined) payload.fecha_referencia = fecha_referencia;
    if (tipo_cambio_compra !== undefined) payload.tipo_cambio_compra = Number(tipo_cambio_compra);
    if (tipo_cambio_venta !== undefined) payload.tipo_cambio_venta = Number(tipo_cambio_venta);
    if (fuente !== undefined) payload.fuente = fuente;
    if (justificacion_override !== undefined) payload.justificacion_override = justificacion_override;
    if (estado_sincronizacion !== undefined) payload.estado_sincronizacion = estado_sincronizacion;

    if (req.body.es_override_manual !== undefined) {
      payload.es_override_manual = req.body.es_override_manual === true;
      payload.id_usuario_override = payload.es_override_manual ? Number(req.user.id_usuario) : null;
      payload.estado_sincronizacion = payload.es_override_manual ? 'MANUAL' : 'SINCRONIZADO';
    }

    await indicador.update(payload);

    await logAccess({
      id_empresa: indicador.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'INDICADOR_ACTUALIZADO',
      req,
      detalle_cambio: { id_indicador: indicador.id_indicador, campos: Object.keys(payload) },
    });

    return res.status(200).json(indicador);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const indicador = await IndicadorEconomico.findByPk(req.params.id);
    if (!indicador) return res.status(404).json({ error: 'Indicador no encontrado' });

    if (!esAdmin(req) && Number(indicador.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    await indicador.destroy();

    await logAccess({
      id_empresa: indicador.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'INDICADOR_ELIMINADO',
      req,
      detalle_cambio: { id_indicador: indicador.id_indicador },
    });

    return res.status(200).json({ message: 'Indicador eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
