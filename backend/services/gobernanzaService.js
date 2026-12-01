'use strict';

const crypto = require('crypto');
const sequelize = require('../config/database');
const {
  Usuario,
  ConsentimientoLegal,
  SolicitudEliminacionDatos,
  BitacoraAuditoriaAcceso,
} = require('../models');

const RETENCION_LEGAL =
  'Retención fiscal y contable obligatoria por 5 años según normativa tributaria (DGT Costa Rica) y Ley N.º 8968';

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

async function anonimizarUsuario({
  id_usuario,
  motivo,
  ip_origen = null,
  verificado_por = 'WEBHOOK_N8N',
}) {
  return sequelize.transaction(async (t) => {
    const usuario = await Usuario.scope('withPassword').findByPk(Number(id_usuario), { transaction: t });
    if (!usuario) {
      const err = new Error('Usuario no encontrado');
      err.code = 'USUARIO_NO_ENCONTRADO';
      throw err;
    }
    if (usuario.estado === 'ANONIMIZADO') {
      const err = new Error('El usuario ya fue anonimizado');
      err.code = 'YA_ANONIMIZADO';
      throw err;
    }

    const correo = usuario.correo;
    const ahora = new Date();
    const marcaTiempo = Date.now();

    await usuario.update(
      {
        nombre_completo: `Usuario Anonimizado #${usuario.id_usuario}`,
        correo: `anon_${usuario.id_usuario}_${marcaTiempo}@anonimizado.local`,
        identificacion: `ANON-${usuario.id_usuario}`,
        estado: 'ANONIMIZADO',
      },
      { transaction: t }
    );

    const solicitud = await SolicitudEliminacionDatos.create(
      {
        id_usuario: usuario.id_usuario,
        motivo,
        estado: 'COMPLETADA',
        datos_anonimizados: true,
        retencion_legal_contable: RETENCION_LEGAL,
        fecha_solicitud: ahora,
        fecha_resolucion: ahora,
      },
      { transaction: t }
    );

    await BitacoraAuditoriaAcceso.create(
      {
        id_empresa: usuario.id_empresa,
        id_usuario: usuario.id_usuario,
        tipo_evento: 'LEY_8968_SOLICITUD_BAJA_ANONIMIZACION',
        ip_origen: ip_origen || null,
        detalle_cambio: {
          id_solicitud: solicitud.id_solicitud,
          estado_usuario: 'ANONIMIZADO',
          retencion_anos: 5,
          verificado_por,
        },
        ocurrido_en: ahora,
      },
      { transaction: t }
    );

    return { solicitud, correo, id_empresa: usuario.id_empresa };
  });
}

module.exports = {
  RETENCION_LEGAL,
  generarHashProbatorio,
  registrarConsentimiento,
  anonimizarUsuario,
};
