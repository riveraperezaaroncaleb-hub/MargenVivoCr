'use strict';

const IBAN_REGEX = /\bCR\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{2}\b/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_CR_REGEX = /(?:\+?506[\s-]?)?\b\d{4}[\s-]?\d{4}\b/g;
const CEDULA_REGEX = /\b\d-\d{4}-\d{4}\b/g;

function enmascararIban(texto) {
  return String(texto || '').replace(IBAN_REGEX, '[IBAN_ENMASCARADO]');
}

function eliminarContactoPii(texto) {
  return String(texto || '')
    .replace(EMAIL_REGEX, '[CORREO_OMITIDO]')
    .replace(PHONE_CR_REGEX, '[TELEFONO_OMITIDO]')
    .replace(CEDULA_REGEX, '[IDENTIFICACION_OMITIDA]')
    .replace(/(?:dirección|domicilio|residencia)\s*[:\-]\s*[^\n.;]+/gi, 'dirección: [DIRECCION_OMITIDA]');
}

function seudonimizarTexto(texto) {
  return enmascararIban(eliminarContactoPii(texto));
}

module.exports = {
  enmascararIban,
  eliminarContactoPii,
  seudonimizarTexto,
};
