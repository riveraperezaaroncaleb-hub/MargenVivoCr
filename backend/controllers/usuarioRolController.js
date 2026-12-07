'use strict';

const { Usuario, Rol, UsuarioRol } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const ATRIBUTOS_USUARIO = ['id_usuario', 'id_empresa', 'nombre_completo', 'correo', 'estado'];
const ATRIBUTOS_ROL = ['id_rol', 'nombre_rol', 'nivel_acceso'];

exports.getAll = async (req, res) => {
  try {
    const where = {};
    if (req.query.id_usuario) where.id_usuario = Number(req.query.id_usuario);
    if (req.query.id_rol) where.id_rol = Number(req.query.id_rol);

    const asignaciones = await UsuarioRol.findAll({
      where,
      include: [
        { model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO },
        { model: Rol, as: 'rol', attributes: ATRIBUTOS_ROL },
      ],
      order: [['asignado_en', 'DESC']],
    });

    return res.status(200).json(asignaciones);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.assign = async (req, res) => {
  try {
    const { id_usuario, id_rol } = req.body;

    if (!id_usuario || !id_rol) {
      return res.status(400).json({ error: 'id_usuario e id_rol son obligatorios' });
    }

    const usuario = await Usuario.findByPk(id_usuario, { attributes: ATRIBUTOS_USUARIO });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const rol = await Rol.findByPk(id_rol, { attributes: ATRIBUTOS_ROL });
    if (!rol) return res.status(404).json({ error: 'Rol no encontrado' });

    const existente = await UsuarioRol.findOne({ where: { id_usuario, id_rol } });
    if (existente) return res.status(409).json({ error: 'El usuario ya tiene ese rol asignado' });

    const asignacion = await UsuarioRol.create({
      id_usuario,
      id_rol,
      asignado_por_usuario: req.user.id_usuario,
      asignado_en: new Date(),
    });

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'ROL_ASIGNADO',
      req,
      detalle_cambio: { id_usuario, id_rol, nombre_rol: rol.nombre_rol },
    });

    return res.status(201).json(asignacion);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.remove = async (req, res) => {
  try {
    const asignacion = await UsuarioRol.findByPk(req.params.id, {
      include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }],
    });
    if (!asignacion) return res.status(404).json({ error: 'Asignación no encontrada' });

    await asignacion.destroy();

    await logAccess({
      id_empresa: asignacion.usuario ? asignacion.usuario.id_empresa : null,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'ROL_REVOCADO',
      req,
      detalle_cambio: {
        id_usuario_rol: asignacion.id_usuario_rol,
        id_usuario: asignacion.id_usuario,
        id_rol: asignacion.id_rol,
      },
    });

    return res.status(200).json({ message: 'Rol revocado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
