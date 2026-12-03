'use strict';

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const sequelize = require('../config/database');
const {
  Usuario,
  ConsentimientoLegal,
  SolicitudEliminacionDatos,
  BitacoraAuditoriaAcceso,
  PerfilFacial,
  PasswordResetToken,
} = require('../models');
const { sendConstanciaGobernanzaEmail } = require('./emailService');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RETENCION_LEGAL =
  'Retención fiscal y contable obligatoria por 5 años según normativa tributaria (DGT Costa Rica) y Ley N.º 8968';

/**
 * Datos que SÍ se eliminan o reemplazan al anonimizar. Quedan registrados en bitácora.
 */
const DATOS_ELIMINADOS = [
  'nombre_completo',
  'correo',
  'identificacion',
  'departamento_area',
  'contrasena_hash',
  'perfiles_faciales',
  'tokens_recuperacion_contrasena',
];

/**
 * Datos que se conservan, con su justificación legal o contable.
 * Ninguno contiene identificación directa del titular: los registros
 * contables apuntan a la empresa y el usuario queda anonimizado.
 */
const DATOS_CONSERVADOS = Object.freeze([
  {
    categoria: 'consentimientos_legales',
    base: 'Prueba de la aceptación de términos y política de privacidad (Ley N.º 8968).',
    contenido: 'Versiones aceptadas, fecha y hash probatorio SHA-256.',
  },
  {
    categoria: 'registros_contables_fiscales',
    base: 'Obligación de conservación contable y tributaria (DGT Costa Rica).',
    contenido: 'Ventas, compras, gastos y movimientos de la empresa, sin datos personales del titular.',
  },
  {
    categoria: 'bitacora_auditoria',
    base: 'Trazabilidad de seguridad y control interno.',
    contenido: 'Eventos de acceso y de gobernanza con referencia al usuario anonimizado.',
  },
]);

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

async function registrarConsentimiento({
  id_usuario,
  version_terminos = 'v1.0',
  version_privacidad = 'v1.0-Ley8968',
  acepto_terminos = false,
  acepto_privacidad = false,
  ip_registro = null,
  fecha_aceptacion = new Date(),
}) {
  const datos = {
    id_usuario: Number(id_usuario),
    version_terminos: String(version_terminos).slice(0, 30),
    version_privacidad: String(version_privacidad).slice(0, 30),
    acepto_terminos: acepto_terminos === true,
    acepto_privacidad: acepto_privacidad === true,
    ip_registro: ip_registro ? String(ip_registro).slice(0, 45) : null,
    fecha_aceptacion: fecha_aceptacion instanceof Date ? fecha_aceptacion : new Date(fecha_aceptacion),
  };

  if (!datos.acepto_terminos || !datos.acepto_privacidad) {
    const err = new Error('Debe aceptar los términos y la política de privacidad');
    err.code = 'CONSENTIMIENTO_INCOMPLETO';
    throw err;
  }

  const hash_probatorio_sha256 = generarHashProbatorio(datos);
  const existente = await ConsentimientoLegal.findOne({
    where: { id_usuario: datos.id_usuario, hash_probatorio_sha256 },
  });
  if (existente) return { registro: existente, reutilizado: true, hash_probatorio_sha256 };

  const registro = await ConsentimientoLegal.create({ ...datos, hash_probatorio_sha256 });
  return { registro, reutilizado: false, hash_probatorio_sha256 };
}

function errorConCodigo(codigo, mensaje) {
  const err = new Error(mensaje);
  err.code = codigo;
  return err;
}

/**
 * Anonimiza de forma real a un titular dentro de una transacción:
 * - Reemplaza nombre, correo, identificación y departamento por valores no identificables.
 * - Invalida la contraseña (hash irreversible aleatorio) y elimina tokens de recuperación.
 * - Elimina TODOS los perfiles faciales (dato biométrico sin retención legal que lo justifique).
 * - Marca la solicitud como COMPLETADA o crea una nueva si no se indica `id_solicitud`.
 * - Registra en bitácora qué se eliminó y qué se conservó, con su justificación.
 *
 * Devuelve el correo ORIGINAL para enviar la constancia; se usa solo después de confirmar la transacción.
 */
async function anonimizarUsuario({
  id_usuario,
  motivo,
  ip_origen = null,
  verificado_por = 'WEBHOOK_N8N',
  id_solicitud = null,
}) {
  return sequelize.transaction(async (t) => {
    const usuario = await Usuario.scope('withPassword').findByPk(Number(id_usuario), { transaction: t });
    if (!usuario) throw errorConCodigo('USUARIO_NO_ENCONTRADO', 'Usuario no encontrado');
    if (usuario.estado === 'ANONIMIZADO') throw errorConCodigo('YA_ANONIMIZADO', 'El usuario ya fue anonimizado');

    const correoOriginal = usuario.correo;
    const ahora = new Date();

    const perfilesEliminados = await PerfilFacial.destroy({
      where: { id_usuario: usuario.id_usuario },
      transaction: t,
    });
    const tokensEliminados = await PasswordResetToken.destroy({
      where: { id_usuario: usuario.id_usuario },
      transaction: t,
    });

    const contrasenaInutil = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), SALT_ROUNDS);

    await usuario.update(
      {
        nombre_completo: `Usuario anonimizado #${usuario.id_usuario}`,
        correo: `anon_${usuario.id_usuario}_${Date.now()}@anonimizado.local`,
        identificacion: `ANON-${usuario.id_usuario}`,
        departamento_area: null,
        password_hash: contrasenaInutil,
        ultimo_acceso: null,
        estado: 'ANONIMIZADO',
      },
      { transaction: t }
    );

    const datosSolicitud = {
      estado: 'COMPLETADA',
      datos_anonimizados: true,
      retencion_legal_contable: RETENCION_LEGAL,
      fecha_resolucion: ahora,
    };

    let solicitud;
    if (id_solicitud) {
      solicitud = await SolicitudEliminacionDatos.findByPk(Number(id_solicitud), { transaction: t });
      if (!solicitud || Number(solicitud.id_usuario) !== usuario.id_usuario) {
        throw errorConCodigo('SOLICITUD_NO_CORRESPONDE', 'La solicitud no corresponde a este usuario');
      }
      await solicitud.update(datosSolicitud, { transaction: t });
    } else {
      solicitud = await SolicitudEliminacionDatos.create(
        { ...datosSolicitud, id_usuario: usuario.id_usuario, motivo, fecha_solicitud: ahora },
        { transaction: t }
      );
    }

    await BitacoraAuditoriaAcceso.create(
      {
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'LEY_8968_SOLICITUD_BAJA_ANONIMIZACION',
        ip_origen: ip_origen || null,
        detalle_cambio: {
          id_solicitud: solicitud.id_solicitud,
          estado_usuario: 'ANONIMIZADO',
          verificado_por,
          datos_eliminados: DATOS_ELIMINADOS,
          perfiles_faciales_eliminados: perfilesEliminados,
          tokens_recuperacion_eliminados: tokensEliminados,
          datos_conservados: DATOS_CONSERVADOS,
          retencion_anos_referencia: 5,
        },
        ocurrido_en: ahora,
      },
      { transaction: t }
    );

    return {
      solicitud,
      correo: correoOriginal,
      id_empresa: usuario.id_empresa,
      perfiles_faciales_eliminados: perfilesEliminados,
    };
  });
}

/**
 * Envía la constancia de baja al correo ORIGINAL del titular.
 * Nunca lanza error: si el envío falla, la anonimización ya es válida y el resultado
 * queda reportado como "fallido" para reenviarla.
 */
async function notificarConstanciaBaja({ correo, id_solicitud }) {
  if (!correo || !EMAIL_REGEX.test(String(correo))) return { proveedor: 'omitido' };
  try {
    return await sendConstanciaGobernanzaEmail({
      to: correo,
      tipo: 'BAJA',
      idReferencia: id_solicitud,
      fecha: new Date().toISOString().slice(0, 10),
    });
  } catch {
    return { proveedor: 'fallido' };
  }
}

module.exports = {
  RETENCION_LEGAL,
  DATOS_ELIMINADOS,
  DATOS_CONSERVADOS,
  generarHashProbatorio,
  registrarConsentimiento,
  anonimizarUsuario,
  notificarConstanciaBaja,
};
