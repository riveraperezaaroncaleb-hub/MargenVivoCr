'use strict';

const { DocumentoRag } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

const JERARQUIA_ROLES = {
  Cliente: 10,
  Auditor: 40,
  Colaborador: 50,
  Administrador: 100,
};

function nivelUsuario(req) {
  const roles = (Array.isArray(req.user.roles) ? req.user.roles : [req.user.rol])
    .map((rol) => (typeof rol === 'string' ? rol : rol && rol.nombre_rol))
    .filter(Boolean);
  return roles.reduce((nivel, rol) => Math.max(nivel, JERARQUIA_ROLES[rol] || 0), 0);
}

exports.listar = async (req, res) => {
  try {
    const nivel = nivelUsuario(req);
    const docs = await DocumentoRag.findAll({
      where: { id_empresa: req.user.id_empresa, activo: true },
      order: [['creado_en', 'DESC']],
    });

    const permitidos = docs.filter((d) => nivel >= (JERARQUIA_ROLES[d.rol_minimo_acceso] || 100));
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

    const nivel = nivelUsuario(req);
    const nivelMinimo = JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100;
    if (nivel < nivelMinimo) {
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
    if (!(rol_minimo_acceso in JERARQUIA_ROLES)) {
      return res.status(400).json({ error: 'rol_minimo_acceso inválido' });
    }
    if (JERARQUIA_ROLES[rol_minimo_acceso] > nivelUsuario(req)) {
      return res.status(403).json({ error: 'No puede asignar un nivel de acceso superior al suyo' });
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
