'use strict';

const { EjecucionN8n } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.workflow_codigo) where.workflow_codigo = req.query.workflow_codigo;
    const ejecuciones = await EjecucionN8n.findAll({
      where,
      order: [['ejecutada_en', 'DESC']],
      limit: 100,
    });
    return res.status(200).json(ejecuciones);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.registrar = async (req, res) => {
  try {
    const {
      workflow_codigo,
      nombre_workflow,
      disparador,
      estado,
      latencia_ms = 0,
      resumen_resultado = null,
    } = req.body;

    if (!workflow_codigo || !nombre_workflow || !disparador || !estado) {
      return res.status(400).json({
        error: 'workflow_codigo, nombre_workflow, disparador y estado son obligatorios',
      });
    }

    const nueva = await EjecucionN8n.create({
      id_empresa: req.user.id_empresa,
      workflow_codigo,
      nombre_workflow,
      disparador,
      estado,
      latencia_ms,
      resumen_resultado,
      ejecutada_en: new Date(),
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
