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
  PasswordResetToken,
} = require('../models');
const { getJwtSecret } = require('../middlewares/authMiddleware');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');
const { sendPasswordResetEmail } = require('../services/emailService');

const SALT_ROUNDS = 10;
const PASSWORD_RESET_EXPIRES_MIN = 30;
const PASSWORD_RESET_EXPIRES_MAX = 120;

function minutosExpiracionReset() {
  const configurado = Number(process.env.PASSWORD_RESET_EXPIRES_MIN);
  if (!Number.isFinite(configurado) || configurado <= 0) return PASSWORD_RESET_EXPIRES_MIN;
  return Math.min(Math.max(Math.trunc(configurado), 5), PASSWORD_RESET_EXPIRES_MAX);
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function codigoInvitacionValido(valor) {
  const esperado = process.env.REGISTRO_CODIGO;
  if (!esperado) return false;
  const recibido = Buffer.from(String(valor || ''));
  const esperadoBuffer = Buffer.from(esperado);
  return recibido.length === esperadoBuffer.length && crypto.timingSafeEqual(recibido, esperadoBuffer);
}

function duracionCookie() {
  const configurado = process.env.JWT_EXPIRES_IN || '8h';
  const coincidencia = /^(\d+)([smhd])$/.exec(configurado);
  if (!coincidencia) return 8 * 60 * 60 * 1000;
  const factores = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return Number(coincidencia[1]) * factores[coincidencia[2]];
}

exports.register = async (req, res) => {
  const empresaPermitida = process.env.REGISTRO_ID_EMPRESA;
  if (
    !codigoInvitacionValido(req.body.codigo_invitacion) ||
    (empresaPermitida && Number(req.body.id_empresa) !== Number(empresaPermitida))
  ) {
    return res.status(403).json({ error: 'Registro no autorizado' });
  }

  const t = await sequelize.transaction();
  try {
    const {
      id_empresa,
      nombre_completo,
      correo,
      password,
      identificacion,
      departamento_area,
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

    const rolDestino = await Rol.findOne({ where: { nombre_rol: 'Cliente' }, transaction: t });
    if (!rolDestino) {
      await t.rollback();
      return res.status(500).json({ error: 'Configuración de roles incompleta' });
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
      maxAge: duracionCookie(),
    });

    return res.status(200).json({
      message: 'Autenticación exitosa',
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

exports.forgotPassword = async (req, res) => {
  const respuestaGenerica = {
    message: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
  };

  try {
    const usuario = await Usuario.findOne({ where: { correo: req.body.correo } });

    if (!usuario || usuario.estado !== 'ACTIVO') {
      await logAccess({
        tipo_evento: 'SOLICITUD_RECUPERACION_PASSWORD',
        req,
        detalle_cambio: { resultado: 'SIN_COINCIDENCIA' },
      });
      return res.status(200).json(respuestaGenerica);
    }

    const token = crypto.randomBytes(32).toString('hex');
    const token_hash = hashResetToken(token);
    const ahora = new Date();
    const expira_en = new Date(ahora.getTime() + minutosExpiracionReset() * 60 * 1000);

    const t = await sequelize.transaction();
    try {
      await PasswordResetToken.update(
        { usado_en: ahora },
        { where: { id_usuario: usuario.id_usuario, usado_en: null }, transaction: t }
      );
      await PasswordResetToken.create(
        {
          id_usuario: usuario.id_usuario,
          token_hash,
          expira_en,
          ip_solicitud: req.ip || null,
          creado_en: ahora,
        },
        { transaction: t }
      );
      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const resetUrl = `${baseUrl}/restablecer-password?token=${encodeURIComponent(token)}`;

    try {
      await sendPasswordResetEmail({
        to: usuario.correo,
        nombre: usuario.nombre_completo,
        resetUrl,
        expiresMinutes: minutosExpiracionReset(),
      });
    } catch (mailError) {
      await logAccess({
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'RECUPERACION_PASSWORD_ENVIO_FALLIDO',
        req,
        detalle_cambio: { motivo: mailError.code || 'ERROR_ENVIO', estado_http: mailError.status || null },
      });
      return res.status(200).json(respuestaGenerica);
    }

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: usuario.id_usuario,
      tipo_evento: 'SOLICITUD_RECUPERACION_PASSWORD',
      req,
      detalle_cambio: { resultado: 'ENLACE_ENVIADO', expira_en: expira_en.toISOString() },
    });

    return res.status(200).json(respuestaGenerica);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.resetPassword = async (req, res) => {
  const { token, password } = req.body;
  let t;

  try {
    t = await sequelize.transaction();

    const registro = await PasswordResetToken.findOne({
      where: { token_hash: hashResetToken(token) },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!registro || registro.usado_en || new Date(registro.expira_en).getTime() <= Date.now()) {
      await t.rollback();
      await logAccess({
        tipo_evento: 'PASSWORD_RESTABLECIDO_FALLIDO',
        req,
        detalle_cambio: { motivo: 'TOKEN_INVALIDO_O_EXPIRADO' },
      });
      return res.status(400).json({ error: 'El enlace de recuperación es inválido o expiró. Solicita uno nuevo.' });
    }

    const usuario = await Usuario.findByPk(registro.id_usuario, {
      attributes: ['id_usuario', 'id_empresa', 'estado'],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!usuario || usuario.estado !== 'ACTIVO') {
      await t.rollback();
      await logAccess({
        id_empresa: usuario ? usuario.id_empresa : null,
        id_usuario: registro.id_usuario,
        tipo_evento: 'PASSWORD_RESTABLECIDO_FALLIDO',
        req,
        detalle_cambio: { motivo: 'USUARIO_NO_ACTIVO' },
      });
      return res.status(400).json({ error: 'El enlace de recuperación es inválido o expiró. Solicita uno nuevo.' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const ahora = new Date();

    await Usuario.update({ password_hash }, { where: { id_usuario: usuario.id_usuario }, transaction: t });

    await PasswordResetToken.update(
      { usado_en: ahora },
      { where: { id_usuario: usuario.id_usuario, usado_en: null }, transaction: t }
    );

    await t.commit();

    await logAccess({
      id_empresa: usuario.id_empresa,
      id_usuario: usuario.id_usuario,
      tipo_evento: 'PASSWORD_RESTABLECIDO',
      req,
      detalle_cambio: { metodo: 'TOKEN_EMAIL' },
    });

    return res.status(200).json({ message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });
  } catch (err) {
    if (t) {
      try {
        await t.rollback();
      } catch {
        // La transacción ya fue cerrada
      }
    }
    return handleSequelizeError(res, err);
  }
};

exports.logout = async (_req, res) => {
  const opciones = {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
  };
  res.clearCookie('access_token', opciones);
  res.clearCookie('csrf_token', opciones);
  return res.status(200).json({ message: 'Sesión cerrada' });
};

exports.me = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.user.id_usuario, {
      attributes: ['id_usuario', 'id_empresa', 'nombre_completo', 'correo'],
      include: [
        { model: Empresa, as: 'empresa', attributes: ['id_empresa', 'nombre_comercial', 'moneda_base'] },
        { model: Rol, as: 'roles', attributes: ['nombre_rol'], through: { attributes: [] } },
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
