'use strict';

const { body, param, validationResult } = require('express-validator');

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

const validateLogin = [
  body('correo').trim().isEmail().normalizeEmail().withMessage('Correo electrónico inválido'),
  body('password').isString().notEmpty().withMessage('Contraseña requerida'),
  handleValidationErrors,
];

const validateSolicitudBaja = [
  body('password').isString().notEmpty().withMessage('Contraseña actual requerida para confirmar baja'),
  body('motivo').trim().escape().isLength({ min: 5, max: 1000 }).withMessage('Debe indicar un motivo válido'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  validateIdParam,
  validateRegister,
  validateLogin,
  validateSolicitudBaja,
};
