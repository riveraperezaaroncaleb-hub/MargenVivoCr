'use strict';

const { DocumentoRag } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

const JERARQUIA_ROLES = {
  Cliente: 10,
  Auditor: 40,
  Colaborador: 50,
  Administrador: 100,
};

exports.listar = async (req, res) => {
  try {
    const nivelUsuario = JERARQUIA_ROLES[req.user.rol] || 0;
    const docs = await DocumentoRag.findAll({
      where: { id_empresa: req.user.id_empresa, activo: true },
      order: [['creado_en', 'DESC']],
    });

    const permitidos = docs.filter(
      (d) => nivelUsuario >= (JERARQUIA_ROLES[d.rol_minimo_acceso] || 100)
    );
    return res.status(200).json(permitidos);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.obtenerPorId = async (req, res) => {
  try {
    const doc = await DocumentoRag.findOne({
      where: { id_documento: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!doc) return res.status(404).json({ error: 'Documento RAG no encontrado' });

    const nivelUsuario = JERARQUIA_ROLES[req.user.rol] || 0;
    const nivelMinimo = JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100;
    if (nivelUsuario < nivelMinimo) {
      return res.status(403).json({ error: 'Nivel de rol insuficiente para este documento' });
    }

    return res.status(200).json(doc);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      titulo,
      categoria_doc,
      rol_minimo_acceso = 'Colaborador',
      contenido_texto,
      fuente_referencia = null,
    } = req.body;

    if (!titulo || !categoria_doc || !contenido_texto) {
      return res.status(400).json({ error: 'titulo, categoria_doc y contenido_texto son obligatorios' });
    }

    const nuevo = await DocumentoRag.create({
      id_empresa: req.user.id_empresa,
      titulo,
      categoria_doc,
      rol_minimo_acceso,
      contenido_texto,
      fuente_referencia,
      activo: true,
      creado_en: new Date(),
    });
    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
