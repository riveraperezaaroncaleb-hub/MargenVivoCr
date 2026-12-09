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
  PerfilFacial,
} = require('../models');
const { getJwtSecret } = require('../middlewares/authMiddleware');
const { handleSequelizeError } = require('../utils/handleError');
const { logAccess } = require('../utils/auditLogger');
const { indiceCiego } = require('../utils/fieldCrypto');
const { sendPasswordResetEmail } = require('../services/emailService');
const { esPruebaVidaValida } = require('../utils/liveness');
const {
  crearDesafioFacial,
  consumirDesafioFacial,
} = require('../services/desafioFacialService');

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

function distanciaEuclidiana(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  let suma = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diferencia = Number(a[i]) - Number(b[i]);
    suma += diferencia * diferencia;
  }
  return Math.sqrt(suma);
}

function similitudCoseno(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
    return -1;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = Number(a[i]);
    const vb = Number(b[i]);
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return -1;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function umbralFacial() {
  const configurado = Number(process.env.FACE_MATCH_THRESHOLD);
  if (!Number.isFinite(configurado) || configurado <= 0) return 0.48;
  return Math.min(Math.max(configurado, 0.3), 0.65);
}

function umbralCosenoFacial() {
  const configurado = Number(process.env.FACE_COSINE_THRESHOLD);
  if (!Number.isFinite(configurado) || configurado <= 0) return 0.88;
  return Math.min(Math.max(configurado, 0.75), 0.99);
}

async function emitirSesion(usuario, req, res, { tipoEvento = 'LOGIN_EXITOSO', detalleCambio = {} } = {}) {
  // Rol principal = el de mayor privilegio (misma jerarquía que authMiddleware), no el primero de la lista.
  const JERARQUIA = { Cliente: 10, Auditor: 40, Colaborador: 50, Administrador: 100 };
  const rolPrincipal = (usuario.roles || [])
    .map((r) => r.nombre_rol)
    .reduce((actual, rol) => ((JERARQUIA[rol] || 0) > (JERARQUIA[actual] || 0) ? rol : actual), 'Cliente');
  const token = jwt.sign(
    {
      id_usuario: usuario.id_usuario,
      id_empresa: usuario.id_empresa,
      tv: usuario.token_version ?? 0,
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
    tipo_evento: tipoEvento,
    req,
    detalle_cambio: { rol: rolPrincipal, ...detalleCambio },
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
      where: { correo_hash: indiceCiego(correo, 'email') },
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

    return emitirSesion(usuario, req, res);
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};

exports.crearDesafioFacial = async (req, res) => {
  const correo = String(req.body.correo || '').trim();
  if (!correo) {
    return res.status(400).json({ error: 'Correo requerido para generar el desafío facial' });
  }
  const desafio = crearDesafioFacial({ correo });
  return res.status(201).json({
    message: 'Desafío facial generado. Expira en 60 segundos y es de un solo uso.',
    ...desafio,
  });
};

exports.loginFacial = async (req, res) => {
  const rechazar = async (motivo, ids = {}, mensaje = 'Rostro no reconocido') => {
    await logAccess({
      ...ids,
      tipo_evento: 'LOGIN_FACIAL_FALLIDO',
      req,
      detalle_cambio: { motivo, ...(ids.detalle || {}) },
    });
    return res.status(401).json({ error: mensaje });
  };

  try {
    const { correo, password, descriptor, liveness, desafio } = req.body;

    if (typeof correo !== 'string' || !correo.trim()) {
      return res.status(400).json({ error: 'Correo requerido para el inicio de sesión facial' });
    }
    // Segundo factor obligatorio: contraseña + rostro. Sin contraseña no se consulta la cuenta.
    if (typeof password !== 'string' || !password) {
      return res.status(401).json({ error: 'Contraseña y rostro requeridos para el inicio de sesión facial' });
    }

    // Desafío de un solo uso con expiración de 60 s. Sin un desafío vigente no se procesa el rostro.
    const estadoDesafio = consumirDesafioFacial(desafio, correo);
    if (!estadoDesafio.valido) {
      return res.status(401).json({
        error: 'Desafío facial inválido, expirado o ya utilizado',
        motivo: estadoDesafio.motivo,
      });
    }

    if (
      !Array.isArray(descriptor) ||
      descriptor.length !== 128 ||
      !descriptor.every((valor) => Number.isFinite(valor))
    ) {
      return res.status(400).json({ error: 'Descriptor facial inválido' });
    }
    if (!esPruebaVidaValida(liveness)) {
      return rechazar('Prueba de vida no superada (posible imagen estática)', {
        detalle: { liveness_rechazado: true },
      });
    }

    // La cuenta se identifica por correo (índice ciego) y el rostro se compara SOLO contra
    // el perfil de esa cuenta. Nunca se busca un rostro entre perfiles de otras cuentas o empresas.
    const usuario = await Usuario.scope('withPassword').findOne({
      where: { correo_hash: indiceCiego(correo.trim(), 'email'), estado: 'ACTIVO' },
      include: [{ model: Rol, as: 'roles', attributes: ['id_rol', 'nombre_rol'], through: { attributes: [] } }],
    });
    if (!usuario) {
      return rechazar('Cuenta no encontrada o inactiva');
    }

    // Factor 1: contraseña (verificada en el servidor).
    const passwordValido = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValido) {
      return rechazar(
        'Contraseña incorrecta',
        { id_empresa: usuario.id_empresa, id_usuario: usuario.id_usuario },
        'Credenciales inválidas'
      );
    }

    // Factor 2: rostro, comparado solo contra el perfil de esta cuenta.
    const perfil = await PerfilFacial.findOne({
      where: {
        id_usuario: usuario.id_usuario,
        id_empresa: usuario.id_empresa,
        consentimiento_biometrico: true,
      },
      attributes: ['id_perfil_facial', 'descriptor'],
    });
    const ids = { id_empresa: usuario.id_empresa, id_usuario: usuario.id_usuario };
    if (!perfil) {
      return rechazar('Sin perfil facial con consentimiento', ids);
    }

    const distancia = distanciaEuclidiana(descriptor, perfil.descriptor);
    const coseno = similitudCoseno(descriptor, perfil.descriptor);
    if (
      !Number.isFinite(distancia) ||
      distancia > umbralFacial() ||
      coseno < umbralCosenoFacial()
    ) {
      return rechazar('Rostro sin coincidencia', {
        ...ids,
        detalle: {
          distancia: Number.isFinite(distancia) ? Number(distancia.toFixed(4)) : null,
          similitud_coseno: Number.isFinite(coseno) ? Number(coseno.toFixed(4)) : null,
        },
      });
    }

    return emitirSesion(usuario, req, res, {
      tipoEvento: 'LOGIN_FACIAL_EXITOSO',
      detalleCambio: {
        id_perfil_facial: perfil.id_perfil_facial,
        distancia: Number(distancia.toFixed(4)),
        similitud_coseno: Number(coseno.toFixed(4)),
        liveness_score: Number(Number(liveness.scoreMovimiento).toFixed(4)),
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
    const usuario = await Usuario.findOne({
      where: { correo_hash: indiceCiego(req.body.correo, 'email') },
    });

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

exports.logout = async (req, res) => {
  const opciones = {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
  };
  try {
    // Revocación real: incrementar la versión invalida el JWT actual y cualquier copia previa.
    // Efecto: cierra la sesión en todos los dispositivos del usuario.
    if (req.user?.id_usuario) {
      await Usuario.increment('token_version', { by: 1, where: { id_usuario: req.user.id_usuario } });
      await logAccess({
        id_empresa: req.user.id_empresa,
        id_usuario: req.user.id_usuario,
        tipo_evento: 'LOGOUT',
        req,
        detalle_cambio: { sesiones_revocadas: true },
      });
    }
  } catch (err) {
    return handleSequelizeError(res, err);
  }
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
