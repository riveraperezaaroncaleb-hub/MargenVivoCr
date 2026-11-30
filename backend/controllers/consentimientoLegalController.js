'use strict';

const crypto = require('crypto');
const { ConsentimientoLegal, Usuario } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const ATRIBUTOS_USUARIO = ['id_usuario', 'id_empresa', 'nombre_completo', 'correo', 'estado'];

function esAdmin(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Administrador'));
}

function esAuditor(req) {
  return Boolean(req.user && req.user.roles && req.user.roles.includes('Auditor'));
}

function generarHashProbatorio(datos) {
  const cadena = [
    datos.id_usuario,
    datos.version_terminos,
    datos.version_privacidad,
    datos.acepto_terminos ? '1' : '0',
    datos.acepto_privacidad ? '1' : '0',
    datos.fecha_aceptacion.toISOString(),
    datos.ip_registro || '',
  ].join('|');

  return crypto.createHash('sha256').update(cadena).digest('hex');
}

exports.getAll = async (req, res) => {
  try {
    const include = esAdmin(req)
      ? [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }]
      : [
          {
            model: Usuario,
            as: 'usuario',
            attributes: ATRIBUTOS_USUARIO,
            where: { id_empresa: req.user.id_empresa },
          },
        ];

    const los = await ConsentimientoLegal.findAll({
      include,
      order: [['fecha_aceptacion', 'DESC']],
    });

    return res.status(200).json(los);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.getById = async (req, res) => {
  try {
    const registro = await ConsentimientoLegal.findByPk(req.params.id, {
      include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }],
    });

    if (!registro) return res.status(404).json({ error: 'Consentimiento no encontrado' });

    const propio = Number(registro.id_usuario) === Number(req.user.id_usuario);
    const mismaEmpresa = registro.usuario && Number(registro.usuario.id_empresa) === Number(req.user.id_empresa);

    if (!esAdmin(req) && !mismaEmpresa) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }
    if (!esAdmin(req) && !esAuditor(req) && !propio) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    return res.status(200).json(registro);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.create = async (req, res) => {
  try {
    const id_usuario = esAdmin(req) && req.body.id_usuario ? Number(req.body.id_usuario) : Number(req.user.id_usuario);

    const usuario = await Usuario.findByPk(id_usuario, { attributes: ATRIBUTOS_USUARIO });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (!esAdmin(req) && Number(usuario.id_empresa) !== Number(req.user.id_empresa)) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }

    const acepto_terminos = req.body.acepto_terminos === true;
    const acepto_privacidad = req.body.acepto_privacidad === true;
    if (!acepto_terminos || !acepto_privacidad) {
      return res.status(400).json({ error: 'Debe aceptar los términos y la política de privacidad' });
    }

    const datos = {
      id_usuario,
      version_terminos: req.body.version_terminos || 'v1.0',
      version_privacidad: req.body.version_privacidad || 'v1.0-Ley8968',
      acepto_terminos,
      acepto_privacidad,
      ip_registro: req.ip || null,
      fecha_aceptacion: new Date(),
    };

    const registro = await ConsentimientoLegal.create({
      ...datos,
      hash_probatorio_sha256: generarHashProbatorio(datos),
    });

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'CONSENTIMIENTO_REGISTRADO',
      req,
      detalle_cambio: { id_consentimiento: registro.id_consentimiento, id_usuario },
    });

    return res.status(201).json(registro);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.revoke = async (req, res) => {
  try {
    const registro = await ConsentimientoLegal.findByPk(req.params.id, {
      include: [{ model: Usuario, as: 'usuario', attributes: ATRIBUTOS_USUARIO }],
    });

    if (!registro) return res.status(404).json({ error: 'Consentimiento no encontrado' });

    const propio = Number(registro.id_usuario) === Number(req.user.id_usuario);
    const mismaEmpresa = registro.usuario && Number(registro.usuario.id_empresa) === Number(req.user.id_empresa);

    if (!esAdmin(req) && !mismaEmpresa) {
      return res.status(403).json({ error: 'Acceso denegado a datos de otra empresa' });
    }
    if (!esAdmin(req) && !esAuditor(req) && !propio) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    await registro.update({ acepto_terminos: false, acepto_privacidad: false });

    await logAccess({
      id_empresa: registro.usuario ? registro.usuario.id_empresa : null,
      id_usuario: req.user.id_usuario,
      tipo_evento: 'CONSENTIMIENTO_REVOCADO',
      req,
      detalle_cambio: { id_consentimiento: registro.id_consentimiento, id_usuario: registro.id_usuario },
    });

    return res.status(200).json({ message: 'Consentimiento revocado correctamente' });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
