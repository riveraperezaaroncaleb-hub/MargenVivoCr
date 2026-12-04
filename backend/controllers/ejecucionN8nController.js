'use strict';

const fs = require('fs');
const path = require('path');
const { EjecucionN8n } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

const WORKFLOWS_DIR = path.join(__dirname, '..', 'n8n', 'workflows');
const CODIGOS_VALIDOS = ['WF-01', 'WF-02', 'WF-03'];
const ESTADOS_VALIDOS = ['EXITOSO', 'FALLIDO'];

function leerWorkflows() {
  if (!fs.existsSync(WORKFLOWS_DIR)) return [];
  return fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((archivo) => archivo.endsWith('.json'))
    .map((archivo) => JSON.parse(fs.readFileSync(path.join(WORKFLOWS_DIR, archivo), 'utf8')))
    .sort((a, b) => String(a.workflow_codigo).localeCompare(String(b.workflow_codigo)));
}

exports.listarWorkflows = (_req, res) => {
  try {
    return res.status(200).json(leerWorkflows());
  } catch (_) {
    return res.status(500).json({ error: 'No fue posible leer los workflows' });
  }
};

exports.obtenerWorkflow = (req, res) => {
  try {
    const workflow = leerWorkflows().find((item) => item.workflow_codigo === req.params.codigo);
    if (!workflow) return res.status(404).json({ error: 'Workflow no encontrado' });
    return res.status(200).json(workflow);
  } catch (_) {
    return res.status(500).json({ error: 'No fue posible leer el workflow' });
  }
};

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
    if (!CODIGOS_VALIDOS.includes(workflow_codigo)) {
      return res.status(400).json({ error: `workflow_codigo debe ser uno de: ${CODIGOS_VALIDOS.join(', ')}` });
    }
    if (!ESTADOS_VALIDOS.includes(estado)) {
      return res.status(400).json({ error: `estado debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}` });
    }

    const nueva = await EjecucionN8n.create({
      id_empresa: req.user.id_empresa,
      workflow_codigo,
      nombre_workflow,
      disparador,
      estado,
      latencia_ms: Number(latencia_ms) || 0,
      resumen_resultado,
      ejecutada_en: new Date(),
    });
    return res.status(201).json(nueva);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
