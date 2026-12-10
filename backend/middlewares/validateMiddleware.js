'use strict';

const { body, param, validationResult } = require('express-validator');
const { LIMITES_LIVENESS } = require('../utils/liveness');

// Cédula CR: física (9 dígitos, con o sin guiones) o jurídica/DIMEX (10-12 dígitos)
const CEDULA_CR_REGEX = /^(\d-?\d{4}-?\d{4}|\d-?\d{3}-?\d{6}|\d{10,12})$/;

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Error de validación',
      detalles: errors.array().map((e) => ({ campo: e.path, mensaje: e.msg })),
    });
  }
  return next();
}

const validateIdParam = [
  param('id').isInt({ min: 1 }).withMessage('ID inválido'),
  handleValidationErrors,
];

const validateRegister = [
  body('codigo_invitacion').isString().notEmpty().withMessage('Código de invitación requerido'),
  body('id_empresa').isInt({ min: 1 }).withMessage('id_empresa obligatorio y numérico'),
  body('nombre_completo').trim().escape().isLength({ min: 3, max: 150 }).withMessage('nombre_completo inválido'),
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('identificacion')
    .trim()
    .matches(CEDULA_CR_REGEX)
    .withMessage('Identificación inválida (use cédula física o jurídica de Costa Rica)'),
  body('password')
    .isString()
    .isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
    .withMessage('La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo'),
  body('acepto_terminos').custom((v) => v === true).withMessage('Debe aceptar los términos de uso'),
  body('acepto_privacidad').custom((v) => v === true).withMessage('Debe aceptar la política de privacidad (Ley 8968)'),
  handleValidationErrors,
];

const validateSolicitudRegistro = [
  body('id_empresa').optional().isInt({ min: 1 }).withMessage('id_empresa inválido'),
  body('nombre_completo').trim().escape().isLength({ min: 3, max: 150 }).withMessage('nombre_completo inválido'),
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('identificacion')
    .trim()
    .matches(CEDULA_CR_REGEX)
    .withMessage('Identificación inválida (use cédula física o jurídica de Costa Rica)'),
  body('rol_solicitado')
    .optional()
    .isIn(['Colaborador', 'Auditor', 'Cliente'])
    .withMessage('Rol solicitado inválido'),
  body('password')
    .isString()
    .isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
    .withMessage('La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo'),
  body('acepto_terminos').custom((v) => v === true).withMessage('Debe aceptar los términos de uso'),
  body('acepto_privacidad').custom((v) => v === true).withMessage('Debe aceptar la política de privacidad (Ley 8968)'),
  handleValidationErrors,
];

const validateLogin = [
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('password').isString().notEmpty().withMessage('Contraseña requerida'),
  handleValidationErrors,
];

const reglasLiveness = [
  body('liveness').isObject().withMessage('Se requiere verificación de prueba de vida'),
  body('liveness.framesAnalizados')
    .isInt({ min: LIMITES_LIVENESS.minFrames, max: LIMITES_LIVENESS.maxFrames })
    .withMessage('Frames de prueba de vida insuficientes'),
  body('liveness.duracionMs')
    .isInt({ min: LIMITES_LIVENESS.minDurationMs, max: LIMITES_LIVENESS.maxDurationMs })
    .withMessage('Duración de prueba de vida inválida'),
  body('liveness.varianzaDescriptor')
    .isFloat({ min: LIMITES_LIVENESS.minVariance, max: LIMITES_LIVENESS.maxVariance })
    .withMessage('Varianza biométrica inválida'),
  body('liveness.scoreMovimiento')
    .isFloat({ min: LIMITES_LIVENESS.minMovementScore, max: LIMITES_LIVENESS.maxMovementScore })
    .withMessage('Movimiento facial insuficiente'),
  body('liveness.parpadeoDetectado').isBoolean().withMessage('parpadeoDetectado inválido'),
  body('liveness.movimientoCabeza').isBoolean().withMessage('movimientoCabeza inválido'),
  body('liveness.variacionProfundidad').isBoolean().withMessage('variacionProfundidad inválido'),
  body('liveness')
    .custom(
      (valor) =>
        valor &&
        (valor.parpadeoDetectado === true ||
          valor.movimientoCabeza === true ||
          valor.variacionProfundidad === true)
    )
    .withMessage('No se detectaron micro-movimientos faciales reales'),
];

const validateLoginFacial = [
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('password').isString().notEmpty().withMessage('Contraseña requerida'),
  body('descriptor')
    .isArray({ min: 128, max: 128 })
    .withMessage('El descriptor facial debe contener 128 valores'),
  body('descriptor.*').isFloat().withMessage('El descriptor facial contiene valores inválidos'),
  ...reglasLiveness,
  handleValidationErrors,
];

const validateSolicitudBaja = [
  body('password').isString().notEmpty().withMessage('Contraseña actual requerida para confirmar baja'),
  body('motivo').trim().escape().isLength({ min: 5, max: 1000 }).withMessage('Debe indicar un motivo válido'),
  handleValidationErrors,
];

const validateForgotPassword = [
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  handleValidationErrors,
];

const validateResetPassword = [
  body('token')
    .isString()
    .matches(/^[a-f0-9]{64}$/i)
    .withMessage('Token de recuperación inválido'),
  body('password')
    .isString()
    .isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
    .withMessage('La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo'),
  handleValidationErrors,
];

const validateCreateUsuario = [
  body('nombre_completo').trim().escape().isLength({ min: 3, max: 150 }).withMessage('nombre_completo inválido'),
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('identificacion')
    .trim()
    .matches(CEDULA_CR_REGEX)
    .withMessage('Identificación inválida (use cédula física o jurídica de Costa Rica)'),
  body('password')
    .isString()
    .isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
    .withMessage('La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo'),
  body('id_empresa').optional().isInt({ min: 1 }).withMessage('id_empresa inválido'),
  body('id_rol').optional().isInt({ min: 1 }).withMessage('id_rol inválido'),
  body('nombre_rol')
    .optional()
    .isIn(['Administrador', 'Colaborador', 'Auditor', 'Cliente'])
    .withMessage('Rol inválido'),
  body('estado').optional().isIn(['ACTIVO', 'INACTIVO', 'BLOQUEADO']).withMessage('Estado inválido'),
  handleValidationErrors,
];

const validateCreateEmpresa = [
  body('cedula_juridica')
    .trim()
    .matches(/^[0-9-]{9,30}$/)
    .withMessage('Cédula jurídica inválida'),
  body('razon_social').trim().escape().isLength({ min: 3, max: 150 }).withMessage('razon_social inválida'),
  body('nombre_comercial').trim().escape().isLength({ min: 3, max: 150 }).withMessage('nombre_comercial inválido'),
  body('moneda_base').optional().isIn(['CRC', 'USD']).withMessage('Moneda base inválida'),
  body('estado').optional().isIn(['ACTIVA', 'INACTIVA', 'SUSPENDIDA']).withMessage('Estado inválido'),
  handleValidationErrors,
];

const validateCreatePoliticaCabys = [
  body('codigo_cabys_familia').trim().isLength({ min: 1, max: 13 }).withMessage('Código CABYS inválido'),
  body('nombre_familia').trim().escape().isLength({ min: 3, max: 150 }).withMessage('Nombre de familia inválido'),
  body('margen_minimo_pct').isFloat({ min: 0, max: 100 }).withMessage('Margen mínimo inválido'),
  body('margen_objetivo_pct').isFloat({ min: 0, max: 100 }).withMessage('Margen objetivo inválido'),
  body('dias_runway_minimo').optional().isInt({ min: 0 }).withMessage('Días de runway inválidos'),
  body('id_empresa').optional().isInt({ min: 1 }).withMessage('id_empresa inválido'),
  handleValidationErrors,
];

const validateExtraccionFactura = [
  body('texto_factura').optional().isString().isLength({ max: 100000 }).withMessage('texto_factura inválido'),
  body('archivo_base64').optional().isString().isLength({ max: 6000000 }).withMessage('archivo_base64 excede tamaño permitido'),
  body().custom((value) => {
    const tieneTexto = typeof value?.texto_factura === 'string' && value.texto_factura.trim().length >= 10;
    const tieneArchivo = typeof value?.archivo_base64 === 'string' && value.archivo_base64.trim().length >= 10;
    if (!tieneTexto && !tieneArchivo) {
      throw new Error('Debe enviar texto_factura o archivo_base64');
    }
    return true;
  }),
  body('nombre_archivo').optional().isString().isLength({ max: 255 }).withMessage('nombre_archivo inválido'),
  body('tipo_mime').optional().isString().isLength({ max: 100 }).withMessage('tipo_mime inválido'),
  body('emisor').optional().isString().isLength({ max: 180 }).withMessage('emisor inválido'),
  handleValidationErrors,
];

const validateVincularPerfilFacial = [
  body('id_usuario').optional({ nullable: true }).isInt({ min: 1 }).withMessage('id_usuario inválido'),
  handleValidationErrors,
];

const validateCreatePerfilFacial = [
  body('nombre').trim().escape().isLength({ min: 2, max: 150 }).withMessage('nombre inválido'),
  body('descriptor')
    .isArray({ min: 128, max: 128 })
    .withMessage('El descriptor facial debe contener 128 valores'),
  body('descriptor.*').isFloat().withMessage('El descriptor facial contiene valores inválidos'),
  body('consentimiento_biometrico')
    .custom((valor) => valor === true)
    .withMessage('Debe aceptar el consentimiento para datos biométricos'),
  body('version_consentimiento')
    .optional()
    .isString()
    .isLength({ max: 30 })
    .withMessage('version_consentimiento inválida'),
  body('id_usuario').optional({ nullable: true }).isInt({ min: 1 }).withMessage('id_usuario inválido'),
  ...reglasLiveness,
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  validateExtraccionFactura,
  validateIdParam,
  validateRegister,
  validateSolicitudRegistro,
  validateLogin,
  validateLoginFacial,
  validateSolicitudBaja,
  validateForgotPassword,
  validateResetPassword,
  validateCreateUsuario,
  validateCreateEmpresa,
  validateCreatePoliticaCabys,
  validateCreatePerfilFacial,
  validateVincularPerfilFacial,
};
