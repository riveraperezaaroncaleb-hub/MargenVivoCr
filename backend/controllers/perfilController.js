'use strict';

const { Usuario, Rol, ConsentimientoLegal, SolicitudEliminacionDatos } = require('../models');
const { handleSequelizeError } = require('../utils/handleError');

// Lista blanca: solo estos campos salen en la exportación (HU-18). Nunca password_hash, token_version,
// correo_hash ni datos biométricos crudos.
const ATRIBUTOS_PERFIL = [
  'id_usuario',
  'id_empresa',
  'nombre_completo',
  'correo',
  'identificacion',
  'departamento_area',
  'estado',
  'ultimo_acceso',
  'creado_en',
];
const ATRIBUTOS_CONSENTIMIENTO = [
  'id_consentimiento',
  'version_terminos',
  'version_privacidad',
  'acepto_terminos',
  'acepto_privacidad',
  'fecha_aceptacion',
];
const ATRIBUTOS_SOLICITUD = [
  'id_solicitud',
  'motivo',
  'estado',
  'datos_anonimizados',
  'fecha_solicitud',
  'fecha_resolucion',
];

/**
 * GET /api/perfil/exportar
 * Devuelve en JSON los datos propios del usuario autenticado: perfil, consentimientos y solicitudes.
 * El id sale siempre del token (req.user), nunca de la URL ni del body.
 */
exports.exportarMisDatos = async (req, res) => {
  try {
    const idUsuario = Number(req.user.id_usuario);

    const usuario = await Usuario.findByPk(idUsuario, {
      attributes: ATRIBUTOS_PERFIL,
      include: [{ model: Rol, as: 'roles', attributes: ['nombre_rol'], through: { attributes: [] } }],
    });
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const [consentimientos, solicitudes] = await Promise.all([
      ConsentimientoLegal.findAll({
        where: { id_usuario: idUsuario },
        attributes: ATRIBUTOS_CONSENTIMIENTO,
        order: [['fecha_aceptacion', 'ASC']],
        raw: true,
      }),
      SolicitudEliminacionDatos.findAll({
        where: { id_usuario: idUsuario },
        attributes: ATRIBUTOS_SOLICITUD,
        order: [['fecha_solicitud', 'ASC']],
        raw: true,
      }),
    ]);

    const plano = usuario.toJSON();
    const perfil = {
      ...Object.fromEntries(ATRIBUTOS_PERFIL.map((campo) => [campo, plano[campo] ?? null])),
      roles: (plano.roles || []).map((rol) => rol.nombre_rol),
    };

    return res.status(200).json({
      exportado_en: new Date().toISOString(),
      formato: 'MargenVivo-exportacion-datos-v1',
      base_legal: 'Ley N.º 8968, derecho de acceso del titular',
      perfil,
      consentimientos,
      solicitudes_eliminacion: solicitudes,
    });
  } catch (err) {
    return handleSequelizeError(res, err);
  }
};
