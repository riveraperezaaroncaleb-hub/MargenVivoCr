'use strict';

const { MemoriaAgenteIA } = require('../models');
const { seudonimizarTexto } = require('../utils/piiSanitizer');
const { handleSequelizeError } = require('../utils/handleError');

function esAdminOAuditor(req) {
  const roles = (Array.isArray(req.user.roles) ? req.user.roles : [req.user.rol])
    .map((r) => (typeof r === 'string' ? r : r && r.nombre_rol))
    .filter(Boolean);
  return roles.includes('Administrador') || roles.includes('Auditor');
}

exports.listar = async (req, res) => {
  try {
    const where = { id_empresa: req.user.id_empresa };
    if (req.query.numero_agente) {
      where.numero_agente = Number(req.query.numero_agente);
    }
    if (req.query.activo !== undefined) {
      where.activo = req.query.activo === 'true' || req.query.activo === true;
    }
    if (!esAdminOAuditor(req)) {
      where.id_usuario = req.user.id_usuario;
    }

    const limite = Math.min(Math.max(Number(req.query.limite) || 50, 1), 200);
    const memorias = await MemoriaAgenteIA.findAll({
      where,
      order: [['creado_en', 'DESC']],
      limit: limite,
    });
    return res.status(200).json(memorias);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtenerPorId = async (req, res) => {
  try {
    const where = { id_memoria: req.params.id, id_empresa: req.user.id_empresa };
    if (!esAdminOAuditor(req)) {
      where.id_usuario = req.user.id_usuario;
    }
    const memoria = await MemoriaAgenteIA.findOne({ where });
    if (!memoria) {
      return res.status(404).json({ error: 'Memoria de agente no encontrada' });
    }
    return res.status(200).json(memoria);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      numero_agente,
      clave_memoria = 'nota_manual',
      rol_mensaje = 'system',
      contenido,
      metadatos = null,
    } = req.body || {};

    const num = Number(numero_agente);
    if (!Number.isInteger(num) || num < 1 || num > 8) {
      return res.status(400).json({ error: 'numero_agente debe estar entre 1 y 8' });
    }
    if (!contenido || !String(contenido).trim()) {
      return res.status(400).json({ error: 'contenido es obligatorio' });
    }
    if (!['user', 'assistant', 'system'].includes(rol_mensaje)) {
      return res.status(400).json({ error: 'rol_mensaje inválido (user, assistant o system)' });
    }

    const creada = await MemoriaAgenteIA.create({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      numero_agente: num,
      clave_memoria: String(clave_memoria).trim().slice(0, 120),
      rol_mensaje,
      contenido: seudonimizarTexto(String(contenido).trim()).slice(0, 4000),
      metadatos,
      activo: true,
      creado_en: new Date(),
      actualizado_en: new Date(),
    });
    return res.status(201).json(creada);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.actualizar = async (req, res) => {
  try {
    const where = { id_memoria: req.params.id, id_empresa: req.user.id_empresa };
    if (!esAdminOAuditor(req)) {
      where.id_usuario = req.user.id_usuario;
    }

    const memoria = await MemoriaAgenteIA.findOne({ where });
    if (!memoria) {
      return res.status(404).json({ error: 'Memoria de agente no encontrada' });
    }

    const cambios = { actualizado_en: new Date() };
    if (req.body.clave_memoria !== undefined) {
      cambios.clave_memoria = String(req.body.clave_memoria).trim().slice(0, 120);
    }
    if (req.body.contenido !== undefined) {
      const texto = seudonimizarTexto(String(req.body.contenido).trim());
      if (!texto) return res.status(400).json({ error: 'contenido no puede estar vacío' });
      cambios.contenido = texto.slice(0, 4000);
    }
    if (req.body.activo !== undefined) {
      cambios.activo = Boolean(req.body.activo);
    }
    if (req.body.metadatos !== undefined) {
      cambios.metadatos = req.body.metadatos;
    }

    await memoria.update(cambios);
    return res.status(200).json(memoria);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const where = { id_memoria: req.params.id, id_empresa: req.user.id_empresa };
    if (!esAdminOAuditor(req)) {
      where.id_usuario = req.user.id_usuario;
    }
    const memoria = await MemoriaAgenteIA.findOne({ where });
    if (!memoria) {
      return res.status(404).json({ error: 'Memoria de agente no encontrada' });
    }
    await memoria.destroy();
    return res.status(200).json({ mensaje: 'Memoria de agente eliminada correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.limpiarPorAgente = async (req, res) => {
  try {
    const num = Number(req.params.numero);
    if (!Number.isInteger(num) || num < 1 || num > 8) {
      return res.status(400).json({ error: 'numero de agente inválido' });
    }
    const where = { id_empresa: req.user.id_empresa, numero_agente: num };
    if (!esAdminOAuditor(req)) {
      where.id_usuario = req.user.id_usuario;
    }
    const eliminados = await MemoriaAgenteIA.destroy({ where });
    return res.status(200).json({ mensaje: 'Memoria del agente limpiada', eliminados });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
