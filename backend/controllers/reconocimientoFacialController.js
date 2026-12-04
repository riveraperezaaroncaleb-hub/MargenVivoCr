'use strict';

const { PerfilFacial, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');
const { esPruebaVidaValida } = require('../utils/liveness');

const ATRIBUTOS_PERFIL = [
  'id_perfil_facial',
  'id_empresa',
  'id_usuario',
  'nombre',
  'descriptor',
  'consentimiento_biometrico',
  'version_consentimiento',
  'creado_en',
  'actualizado_en',
];

exports.listar = async (req, res) => {
  try {
    const perfiles = await PerfilFacial.findAll({
      where: { id_empresa: req.user.id_empresa },
      attributes: ATRIBUTOS_PERFIL,
      order: [['creado_en', 'DESC']],
    });

    return res.status(200).json(perfiles);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crear = async (req, res) => {
  try {
    const {
      nombre,
      descriptor,
      consentimiento_biometrico,
      version_consentimiento = 'v1.0',
      id_usuario = null,
      liveness,
    } = req.body;

    if (
      !Array.isArray(descriptor) ||
      descriptor.length !== 128 ||
      !descriptor.every((valor) => Number.isFinite(valor))
    ) {
      return res.status(400).json({ error: 'Descriptor facial inválido' });
    }

    if (!esPruebaVidaValida(liveness)) {
      return res.status(400).json({
        error: 'Prueba de vida no superada: no se puede registrar una fotografía estática',
      });
    }

    if (consentimiento_biometrico !== true) {
      return res.status(400).json({
        error: 'Se requiere consentimiento explícito para almacenar datos biométricos',
      });
    }

    let usuarioId = null;
    if (id_usuario !== null && id_usuario !== undefined && id_usuario !== '') {
      const usuario = await Usuario.findOne({
        where: { id_usuario, id_empresa: req.user.id_empresa },
        attributes: ['id_usuario'],
      });
      if (!usuario) {
        return res.status(404).json({ error: 'Usuario no encontrado en la empresa actual' });
      }
      usuarioId = usuario.id_usuario;
    }

    const perfil = await PerfilFacial.create({
      id_empresa: req.user.id_empresa,
      id_usuario: usuarioId,
      nombre,
      descriptor,
      consentimiento_biometrico: true,
      version_consentimiento,
    });

    await logAccess({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'RECONOCIMIENTO_FACIAL_REGISTRADO',
      req,
      detalle_cambio: {
        id_perfil_facial: perfil.id_perfil_facial,
        nombre: perfil.nombre,
      },
    });

    return res.status(201).json(perfil);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.vincular = async (req, res) => {
  try {
    const perfil = await PerfilFacial.findOne({
      where: {
        id_perfil_facial: req.params.id,
        id_empresa: req.user.id_empresa,
      },
    });

    if (!perfil) {
      return res.status(404).json({ error: 'Perfil facial no encontrado' });
    }

    const idUsuario =
      req.body.id_usuario !== undefined && req.body.id_usuario !== null
        ? Number(req.body.id_usuario)
        : Number(req.user.id_usuario);

    const usuario = await Usuario.findOne({
      where: { id_usuario: idUsuario, id_empresa: req.user.id_empresa },
      attributes: ['id_usuario'],
    });

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado en la empresa actual' });
    }

    if (perfil.id_usuario && Number(perfil.id_usuario) !== Number(usuario.id_usuario)) {
      return res.status(409).json({ error: 'El perfil facial ya está vinculado a otra cuenta' });
    }

    await perfil.update({ id_usuario: usuario.id_usuario, actualizado_en: new Date() });

    await logAccess({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'RECONOCIMIENTO_FACIAL_VINCULADO',
      req,
      detalle_cambio: {
        id_perfil_facial: perfil.id_perfil_facial,
        id_usuario_vinculado: usuario.id_usuario,
      },
    });

    return res.status(200).json({
      message: 'Rostro vinculado a la cuenta para login facial',
      perfil,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.eliminar = async (req, res) => {
  try {
    const perfil = await PerfilFacial.findOne({
      where: {
        id_perfil_facial: req.params.id,
        id_empresa: req.user.id_empresa,
      },
    });

    if (!perfil) {
      return res.status(404).json({ error: 'Perfil facial no encontrado' });
    }

    const idPerfil = perfil.id_perfil_facial;
    const nombre = perfil.nombre;
    await perfil.destroy();

    await logAccess({
      id_empresa: req.user.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'RECONOCIMIENTO_FACIAL_ELIMINADO',
      req,
      detalle_cambio: { id_perfil_facial: idPerfil, nombre },
    });

    return res.status(200).json({ message: 'Perfil facial eliminado' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
