'use strict';

const crypto = require('crypto');

const ALGORITMO = 'aes-256-gcm';
const PREFIJO = 'enc:v1:';
const IV_BYTES = 12;

function claveCifrado() {
  const configurada = process.env.DATA_ENCRYPTION_KEY;
  if (configurada) {
    const buffer = /^[a-f0-9]{64}$/i.test(configurada)
      ? Buffer.from(configurada, 'hex')
      : Buffer.from(configurada, 'base64');
    if (buffer.length === 32) return buffer;
    throw new Error('DATA_ENCRYPTION_KEY debe ser una clave de 32 bytes (64 hex o base64)');
  }

  const secreto = process.env.JWT_SECRET;
  if (!secreto) {
    throw new Error('Falta DATA_ENCRYPTION_KEY o JWT_SECRET para cifrar datos sensibles');
  }
  return crypto.createHash('sha256').update(`campo:${secreto}`).digest();
}

function claveHash() {
  const configurada = process.env.DATA_HASH_KEY;
  if (configurada) return Buffer.from(configurada, 'utf8');
  return crypto.createHash('sha256').update(`indice:${claveCifrado().toString('hex')}`).digest();
}

function esCifrado(valor) {
  return typeof valor === 'string' && valor.startsWith(PREFIJO);
}

function cifrarTexto(valor) {
  if (valor === null || valor === undefined || valor === '') return valor;
  if (esCifrado(valor)) return valor;

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITMO, claveCifrado(), iv);
  const cifrado = Buffer.concat([cipher.update(String(valor), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIJO}${iv.toString('base64')}:${tag.toString('base64')}:${cifrado.toString('base64')}`;
}

function descifrarTexto(valor) {
  if (!esCifrado(valor)) return valor;

  try {
    const partes = valor.slice(PREFIJO.length).split(':');
    if (partes.length !== 3) return valor;
    const [ivB64, tagB64, datosB64] = partes;
    const decipher = crypto.createDecipheriv(ALGORITMO, claveCifrado(), Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const plano = Buffer.concat([decipher.update(Buffer.from(datosB64, 'base64')), decipher.final()]);
    return plano.toString('utf8');
  } catch {
    return valor;
  }
}

function normalizarParaHash(valor, tipo = 'texto') {
  const texto = String(valor).trim();
  if (tipo === 'email') return texto.toLowerCase();
  if (tipo === 'identificacion') return texto.replace(/[\s-]/g, '').toUpperCase();
  return texto.toLowerCase();
}

function indiceCiego(valor, tipo = 'texto') {
  if (valor === null || valor === undefined || valor === '') return null;
  return crypto
    .createHmac('sha256', claveHash())
    .update(normalizarParaHash(valor, tipo))
    .digest('hex');
}

function campoCifrado(atributo, definicion) {
  return {
    ...definicion,
    get() {
      return descifrarTexto(this.getDataValue(atributo));
    },
    set(valor) {
      this.setDataValue(atributo, cifrarTexto(valor));
    },
  };
}

function campoCifradoJson(atributo, definicion) {
  return {
    ...definicion,
    get() {
      const valor = this.getDataValue(atributo);
      if (valor === null || valor === undefined) return valor;
      if (esCifrado(valor)) {
        try {
          return JSON.parse(descifrarTexto(valor));
        } catch {
          return valor;
        }
      }
      return valor;
    },
    set(valor) {
      if (valor === null || valor === undefined) {
        this.setDataValue(atributo, valor);
        return;
      }
      this.setDataValue(atributo, cifrarTexto(JSON.stringify(valor)));
    },
  };
}

module.exports = {
  campoCifrado,
  campoCifradoJson,
  cifrarTexto,
  descifrarTexto,
  esCifrado,
  indiceCiego,
};
