'use strict';

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const sequelize = require('../config/database');
const {
  Usuario,
  Rol,
  UsuarioRol,
  Empresa,
  ConsentimientoLegal,
  BitacoraAuditoriaAcceso,
} = require('../models');
const { getJwtSecret } = require('../middlewares/authMiddleware');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');

const SALT_ROUNDS = 10;

exports.register = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const {
      id_empresa,
      nombre_completo,
      correo,
      password,
      identificacion,
      departamento_area,
      rol = 'Cliente',
      version_terminos = 'v1.0',
      version_privacidad = 'v1.0-Ley8968',
      acepto_terminos,
      acepto_privacidad,
    } = req.body;

    if (acepto_terminos !== true || acepto_privacidad !== true) {
      await t.rollback();
      return res.status(400).json({
        error: 'Debe aceptar los términos de uso y la política de privacidad (Ley N.º 8968)',
      });
    }

    const empresa = await Empresa.findByPk(id_empresa, { transaction: t });
    if (!empresa || empresa.estado !== 'ACTIVA') {
      await t.rollback();
      return res.status(404).json({ error: 'Empresa no encontrada o inactiva' });
    }

    const rolDestino = await Rol.findOne({ where: { nombre_rol: rol }, transaction: t });
    if (!rolDestino) {
      await t.rollback();
      return res.status(400).json({ error: 'Rol inicial inválido' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const ahora = new Date();

    const nuevoUsuario = await Usuario.create(
      {
        id_empresa,
        nombre_completo,
        correo,
        password_hash,
        identificacion,
        estado: 'ACTIVO',
        creado_en: ahora,
        departamento_area: departamento_area || null,
      },
      { transaction: t }
    );

    await UsuarioRol.create(
      {
        id_usuario: nuevoUsuario.id_usuario,
        id_rol: rolDestino.id_rol,
        asignado_por_usuario: null,
        asignado_en: ahora,
      },
      { transaction: t }
    );

    const ipRegistro = req.ip || '0.0.0.0';
    const payloadHash = `${nuevoUsuario.id_usuario}|${correo}|${version_terminos}|${version_privacidad}|${ahora.toISOString()}|${ipRegistro}`;
    const hash_probatorio_sha256 = crypto.createHash('sha256').update(payloadHash).digest('hex');

    await ConsentimientoLegal.create(
      {
        id_usuario: nuevoUsuario.id_usuario,
        version_terminos,
        version_privacidad,
        acepto_terminos: true,
        acepto_privacidad: true,
        hash_probatorio_sha256,
        ip_registro: ipRegistro,
        fecha_aceptacion: ahora,
      },
      { transaction: t }
    );

    await BitacoraAuditoriaAcceso.create(
      {
        id_empresa,
        id_usuario: nuevoUsuario.id_usuario,
        tipo_evento: 'REGISTRO_USUARIO_LEY_8968',
        ip_origen: ipRegistro,
        detalle_cambio: {
          rol_asignado: rolDestino.nombre_rol,
          hash_probatorio_sha256,
        },
        ocurrido_en: ahora,
      },
      { transaction: t }
    );

    await t.commit();

    return res.status(201).json({
      message: 'Usuario registrado correctamente',
      usuario: {
        id_usuario: nuevoUsuario.id_usuario,
        id_empresa: nuevoUsuario.id_empresa,
        nombre_completo: nuevoUsuario.nombre_completo,
        correo: nuevoUsuario.correo,
        rol: rolDestino.nombre_rol,
        estado: nuevoUsuario.estado,
      },
    });
  } catch (err) {
    await t.rollback();
    return handleSequelizeError(res, err);
  }
};

exports.login = async (req, res) => {
  try {
    const { correo, password } = req.body;

    const usuario = await Usuario.scope('withPassword').findOne({
      where: { correo },
      include: [{ model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol'], through: { attributes: [] } }],
    });

    if (!usuario) {
      await logAccess({
        tipo_evento: 'LOGIN_FALLIDO',
        req,
        detalle_cambio: { motivo: 'Usuario no encontrado' },
      });
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) {
      await logAccess({
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'LOGIN_FALLIDO',
        req,
        detalle_cambio: { motivo: 'Contraseña incorrecta' },
      });
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    if (usuario.estado !== 'ACTIVO') {
      await logAccess({
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'LOGIN_BLOQUEADO',
        req,
        detalle_cambio: { estado: usuario.estado },
      });
      return res.status(403).json({ error: `Cuenta en estado ${usuario.estado}` });
    }

    const rolPrincipal = usuario.roles && usuario.roles.length > 0 ? usuario.roles[0].nombre_rol : 'Cliente';
    const token = jwt.sign(
      {
        id_usuario: usuario.id_usuario,
        id_empresa: usuario.id_empresa,
        rol: rolPrincipal,
      },
      getJwtSecret(),
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '8h',
        issuer: 'margenvivo-api',
        audience: 'margenvivo-client',
      }
    );

    await usuario.update({ ultimo_acceso: new Date() });

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: usuario.id_usuario,
      tipo_evento: 'LOGIN_EXITOSO',
      req,
      detalle_cambio: { rol: rolPrincipal },
    });

    const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'strict',
      path: '/',
      maxAge: 8 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: 'Autenticación exitosa',
      token,
      usuario: {
        id_usuario: usuario.id_usuario,
        id_empresa: usuario.id_empresa,
        nombre_completo: usuario.nombre_completo,
        correo: usuario.correo,
        rol: rolPrincipal,
      },
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.me = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.user.id_usuario, {
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial', 'moneda_base'] },
        { model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol', 'nivel_acceso'], through: { attributes: [] } },
      ],
    });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    return res.status(200).json({
      usuario,
      rol_activo: req.user.rol,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
