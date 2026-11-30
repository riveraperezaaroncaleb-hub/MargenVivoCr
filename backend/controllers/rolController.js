'use strict';

const { Rol, UsuarioRol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const ROLES_VALIDOS = ['Administrador', 'Colaborador', 'Auditor', 'Cliente'];

exports.getAll = async (_req, res) => {
  try {
    const roles = await Rol.findAll({ order: [['id_rol', 'ASC']] });
    return res.status(200).json(roles);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });
    return res.status(200).json(rol);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const { nombre_rol, descripcion, nivel_acceso, matriz_permisos_json, es_rol_operativo } = req.body;

    if (!ROLES_VALIDOS.includes(nombre_rol)) {
      return res.status(400).json({ error: `nombre_rol debe ser uno de: ${ROLES_VALIDOS.join(', ')}` });
    }

    const nuevo = await Rol.create({
      nombre_rol,
      descripcion: descripcion || null,
      nivel_acceso: nivel_acceso !== undefined ? Number(nivel_acceso) : 1,
      matriz_permisos_json: matriz_permisos_json || {},
      es_rol_operativo: es_rol_operativo !== undefined ? Boolean(es_rol_operativo) : true,
    });

    await logAccess({
      id_usuario: req.user.id_usuario,
      tipo_evento: 'ROL_CREADO',
      req,
      detalle_cambio: { id_rol: nuevo.id_rol, nombre_rol: nuevo.nombre_rol },
    });

    return res.status(201).json(nuevo);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.update = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });

    const { nombre_rol, descripcion, nivel_acceso, matriz_permisos_json, es_rol_operativo } = req.body;
    const payload = {};

    if (nombre_rol !== undefined) {
      if (!ROLES_VALIDOS.includes(nombre_rol)) {
        return res.status(400).json({ error: `nombre_rol debe ser uno de: ${ROLES_VALIDOS.join(', ')}` });
      }
      payload.nombre_rol = nombre_rol;
    }
    if (descripcion !== undefined) payload.descripcion = descripcion;
    if (nivel_acceso !== undefined) payload.nivel_acceso = Number(nivel_acceso);
    if (matriz_permisos_json !== undefined) payload.matriz_permisos_json = matriz_permisos_json;
    if (es_rol_operativo !== undefined) payload.es_rol_operativo = Boolean(es_rol_operativo);

    await rol.update(payload);

    await logAccess({
      id_usuario: req.user.id_usuario,
      tipo_evento: 'ROL_ACTUALIZADO',
      req,
      detalle_cambio: { id_rol: rol.id_rol, campos: Object.keys(payload) },
    });

    return res.status(200).json(rol);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const rol = await Rol.findByPk(req.params.id);
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });

    const asignaciones = await UsuarioRol.count({ where: { id_rol: rol.id_rol } });
    if (asignaciones > 0) {
      return res.status(409).json({ error: 'No se puede eliminar un rol con usuarios asignados' });
    }

    await rol.destroy();

    await logAccess({
      id_usuario: req.user.id_usuario,
      tipo_evento: 'ROL_ELIMINADO',
      req,
      detalle_cambio: { id_rol: rol.id_rol, nombre_rol: rol.nombre_rol },
    });

    return res.status(200).json({ message: 'Rol eliminado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
