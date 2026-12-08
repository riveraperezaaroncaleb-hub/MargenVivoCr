'use strict';

const { Empresa } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');
const { reevaluarMargenesEmpresa } = require('../services/financeEngineService');

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (!esAdmin(req)) where.id_empresa = req.user.id_empresa;
    if (req.query.estado) where.estado = req.query.estado;

    const empresas = await Empresa.findAll({ where, order: [['id_empresa', 'ASC']] });
    return res.status(200).json(empresas);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });

    if (!esAdmin(req) && Number(empresa.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    return res.status(200).json(empresa);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const {
      cedula_juridica,
      razon_social,
      nombre_comercial,
      rubro_negocio,
      regimen_tributario_dgt,
      moneda_base,
      umbral_alerta_margen,
      dias_cobertura_minima,
      estado,
    } = req.body;

    const empresa = await Empresa.create({
      cedula_juridica,
      razon_social,
      nombre_comercial,
      rubro_negocio: rubro_negocio || null,
      regimen_tributario_dgt: regimen_tributario_dgt || 'TRADICIONAL',
      moneda_base: moneda_base || 'CRC',
      umbral_alerta_margen: umbral_alerta_margen !== undefined ? Number(umbral_alerta_margen) : 15,
      dias_cobertura_minima: dias_cobertura_minima !== undefined ? Number(dias_cobertura_minima) : 15,
      estado: estado || 'ACTIVA',
    });

    await logAccess({
      id_empresa: empresa.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'EMPRESA_CREADA',
      req,
      detalle_cambio: { id_empresa: empresa.id_empresa, razon_social: empresa.razon_social },
    });

    return res.status(201).json(empresa);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });

    const payload = {};
    const campos = [
      'cedula_juridica',
      'razon_social',
      'nombre_comercial',
      'rubro_negocio',
      'regimen_tributario_dgt',
      'moneda_base',
      'umbral_alerta_margen',
      'dias_cobertura_minima',
      'estado',
    ];

    for (const campo of campos) {
      if (req.body[campo] !== undefined) payload[campo] = req.body[campo];
    }
    if (payload.umbral_alerta_margen !== undefined) payload.umbral_alerta_margen = Number(payload.umbral_alerta_margen);
    if (payload.dias_cobertura_minima !== undefined) payload.dias_cobertura_minima = Number(payload.dias_cobertura_minima);

    const umbralAntes = Number(empresa.umbral_alerta_margen);
    await empresa.update(payload);
    if (payload.umbral_alerta_margen !== undefined && Number(payload.umbral_alerta_margen) !== umbralAntes) {
      await reevaluarMargenesEmpresa({ id_empresa: empresa.id_empresa }).catch(() => null);
    }

    await logAccess({
      id_empresa: empresa.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'EMPRESA_ACTUALIZADA',
      req,
      detalle_cambio: { id_empresa: empresa.id_empresa, campos: Object.keys(payload) },
    });

    return res.status(200).json(empresa);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const empresa = await Empresa.findByPk(req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });

    await empresa.update({ estado: 'INACTIVA' });

    await logAccess({
      id_empresa: empresa.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'EMPRESA_DESACTIVADA',
      req,
      detalle_cambio: { id_empresa: empresa.id_empresa },
    });

    return res.status(200).json({ message: 'Empresa desactivada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
