'use strict';

const {
  campoCifrado,
  campoCifradoJson,
  cifrarTexto,
  descifrarTexto,
  esCifrado,
  indiceCiego,
} = require('../../utils/fieldCrypto');

const CLAVE_HEX = 'a'.repeat(64);
const CLAVE_BASE64 = Buffer.alloc(32, 7).toString('base64');

beforeEach(() => {
  process.env.DATA_ENCRYPTION_KEY = CLAVE_HEX;
  process.env.DATA_HASH_KEY = 'clave-hash-de-prueba';
  delete process.env.JWT_SECRET;
});

afterEach(() => {
  delete process.env.DATA_ENCRYPTION_KEY;
  delete process.env.DATA_HASH_KEY;
  delete process.env.JWT_SECRET;
});

describe('cifrarTexto / descifrarTexto', () => {
  test('cifra con AES-GCM y descifra conservando el valor original', () => {
    const original = 'José Pérez · cédula 1-1234-5678';
    const cifrado = cifrarTexto(original);

    expect(cifrado).not.toBe(original);
    expect(cifrado.startsWith('enc:v1:')).toBe(true);
    expect(esCifrado(cifrado)).toBe(true);
    expect(descifrarTexto(cifrado)).toBe(original);
  });

  test('no vuelve a cifrar un valor que ya está cifrado', () => {
    const cifrado = cifrarTexto('dato sensible');
    expect(cifrarTexto(cifrado)).toBe(cifrado);
  });

  test('devuelve intactos null, undefined y cadena vacía', () => {
    expect(cifrarTexto(null)).toBeNull();
    expect(cifrarTexto(undefined)).toBeUndefined();
    expect(cifrarTexto('')).toBe('');
  });

  test('devuelve intacto un texto que no tiene el prefijo de cifrado', () => {
    expect(descifrarTexto('texto plano')).toBe('texto plano');
  });

  test('si el cifrado está corrupto o manipulado, devuelve el valor original sin lanzar', () => {
    expect(descifrarTexto('enc:v1:solo-un-campo')).toBe('enc:v1:solo-un-campo');

    const cifrado = cifrarTexto('dato íntegro');
    const [prefijo, iv, tag, datos] = cifrado.split(':');
    const datosManipulados = `${datos[0] === 'A' ? 'B' : 'A'}${datos.slice(1)}`;
    const manipulado = [prefijo, iv, tag, datosManipulados].join(':');
    expect(descifrarTexto(manipulado)).toBe(manipulado);
  });

  test('una clave distinta no puede descifrar el texto y no filtra la PII', () => {
    const cifrado = cifrarTexto('secreto');
    process.env.DATA_ENCRYPTION_KEY = 'b'.repeat(64);

    expect(descifrarTexto(cifrado)).toBe(cifrado);
  });

  test('acepta DATA_ENCRYPTION_KEY en base64 de 32 bytes', () => {
    process.env.DATA_ENCRYPTION_KEY = CLAVE_BASE64;
    const cifrado = cifrarTexto('base64');
    expect(descifrarTexto(cifrado)).toBe('base64');
  });

  test('falla si no hay clave de cifrado configurada', () => {
    delete process.env.DATA_ENCRYPTION_KEY;
    delete process.env.JWT_SECRET;

    expect(() => cifrarTexto('x')).toThrow('Falta DATA_ENCRYPTION_KEY o JWT_SECRET');
  });

  test('falla si DATA_ENCRYPTION_KEY no representa 32 bytes', () => {
    process.env.DATA_ENCRYPTION_KEY = 'clave-demasiado-corta';
    expect(() => cifrarTexto('x')).toThrow('DATA_ENCRYPTION_KEY debe ser una clave de 32 bytes');
  });
});

describe('indiceCiego', () => {
  test('normaliza correo (minúsculas/espacios) e identificación (sin guiones, mayúsculas)', () => {
    const correoA = indiceCiego('  Aaron@Example.COM ', 'email');
    const correoB = indiceCiego('aaron@example.com', 'email');
    expect(correoA).toBe(correoB);
    expect(correoA).toMatch(/^[a-f0-9]{64}$/);

    const cedulaA = indiceCiego('1-1234-5678', 'identificacion');
    const cedulaB = indiceCiego('112345678', 'identificacion');
    expect(cedulaA).toBe(cedulaB);
  });

  test('valores distintos producen índices distintos', () => {
    expect(indiceCiego('a@example.com', 'email')).not.toBe(indiceCiego('b@example.com', 'email'));
  });

  test('valores vacíos producen null', () => {
    expect(indiceCiego(null)).toBeNull();
    expect(indiceCiego(undefined)).toBeNull();
    expect(indiceCiego('')).toBeNull();
  });

  test('el índice cambia si cambia DATA_HASH_KEY', () => {
    const antes = indiceCiego('a@example.com', 'email');
    process.env.DATA_HASH_KEY = 'otra-clave';
    expect(indiceCiego('a@example.com', 'email')).not.toBe(antes);
  });
});

describe('campoCifrado y campoCifradoJson', () => {
  function crearContexto(valorInicial = null) {
    let valor = valorInicial;
    return {
      getDataValue: () => valor,
      setDataValue: (_atributo, nuevo) => {
        valor = nuevo;
      },
      valorCrudo: () => valor,
    };
  }

  test('campoCifrado cifra al escribir y descifra al leer', () => {
    const campo = campoCifrado('nombre', { type: 'STRING' });
    const ctx = crearContexto();

    campo.set.call(ctx, 'Ana Lucía');
    expect(ctx.valorCrudo()).toMatch(/^enc:v1:/);
    expect(campo.get.call(ctx)).toBe('Ana Lucía');
  });

  test('campoCifradoJson serializa, cifra y recupera el objeto', () => {
    const campo = campoCifradoJson('detalle', { type: 'TEXT' });
    const ctx = crearContexto();

    campo.set.call(ctx, { correo: 'a@example.com', roles: ['Auditor'] });
    expect(ctx.valorCrudo()).toMatch(/^enc:v1:/);
    expect(campo.get.call(ctx)).toEqual({ correo: 'a@example.com', roles: ['Auditor'] });
  });

  test('campoCifradoJson conserva null/undefined y devuelve JSON corrupto sin lanzar', () => {
    const campo = campoCifradoJson('detalle', { type: 'TEXT' });
    const ctx = crearContexto();

    campo.set.call(ctx, null);
    expect(ctx.valorCrudo()).toBeNull();
    expect(campo.get.call(ctx)).toBeNull();

    ctx.setDataValue('detalle', 'enc:v1:invalido');
    expect(campo.get.call(ctx)).toBe('enc:v1:invalido');
  });
});
