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

function esVisibleParaCliente(doc) {
  return doc.es_publico === true || doc.rol_minimo_acceso === 'Cliente';
}

exports.listar = async (req, res) => {
  try {
    const nivel = nivelUsuario(req);
    const esCliente = nivel === JERARQUIA_ROLES.Cliente;
    const docs = await DocumentoRag.findAll({
      where: { id_empresa: req.user.id_empresa, activo: true },
      order: [['creado_en', 'DESC']],
    });

    const permitidos = docs.filter((d) => {
      if (esCliente) return esVisibleParaCliente(d);
      return nivel >= (JERARQUIA_ROLES[d.rol_minimo_acceso] || 100);
    });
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
    const esCliente = nivel === JERARQUIA_ROLES.Cliente;
    const visible = esCliente
      ? esVisibleParaCliente(doc)
      : nivel >= (JERARQUIA_ROLES[doc.rol_minimo_acceso] || 100);
    if (!visible) {
      return res.status(404).json({ error: 'Documento RAG no encontrado' });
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

exports.actualizar = async (req, res) => {
  try {
    const doc = await DocumentoRag.findOne({
      where: { id_documento: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });

    const { titulo, categoria_doc, rol_minimo_acceso, contenido_texto, fuente_referencia, activo } = req.body;
    if (rol_minimo_acceso !== undefined) {
      if (!(rol_minimo_acceso in JERARQUIA_ROLES)) {
        return res.status(400).json({ error: 'rol_minimo_acceso inválido' });
      }
      if (JERARQUIA_ROLES[rol_minimo_acceso] > nivelUsuario(req)) {
        return res.status(403).json({ error: 'No puede asignar un nivel de acceso superior al suyo' });
      }
    }

    await doc.update({
      titulo: titulo !== undefined ? String(titulo).trim() : doc.titulo,
      categoria_doc: categoria_doc !== undefined ? categoria_doc : doc.categoria_doc,
      rol_minimo_acceso: rol_minimo_acceso !== undefined ? rol_minimo_acceso : doc.rol_minimo_acceso,
      contenido_texto: contenido_texto !== undefined ? String(contenido_texto) : doc.contenido_texto,
      fuente_referencia: fuente_referencia !== undefined ? fuente_referencia : doc.fuente_referencia,
      activo: activo !== undefined ? Boolean(activo) : doc.activo,
    });
    return res.status(200).json(doc);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const doc = await DocumentoRag.findOne({
      where: { id_documento: req.params.id, id_empresa: req.user.id_empresa },
    });
    if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });

    await doc.destroy();
    return res.status(200).json({ message: 'Documento eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
