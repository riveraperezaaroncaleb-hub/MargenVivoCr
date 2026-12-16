'use strict';

require('dotenv').config();
const bcrypt = require('bcrypt');
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { cifrarTexto, descifrarTexto, indiceCiego } = require('../utils/fieldCrypto');

const LOGIN_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@margenvivo.cr').trim().toLowerCase();
const LOGIN_ADMIN_NOMBRE = (process.env.ADMIN_NAME || 'Administrador Principal').trim();
const PASSWORD_POR_DEFECTO = 'MargenVivo#2026$Admin';
// Hash bcrypt de la contraseña por defecto (no se guarda en texto plano).
const LOGIN_ADMIN_PASSWORD_HASH = '$2b$10$HZBlLZkbR1Orb4gCmdJ3tuS1zmcgCGwry7vw2m3IsZKMouwT/Mr/C';
const SALT_ROUNDS = 10;

function puedeCifrar() {
  try {
    cifrarTexto('verificacion');
    return true;
  } catch {
    return false;
  }
}

function textoSeguro(valor, cifrar) {
  if (valor === null || valor === undefined || valor === '') return valor;
  return cifrar ? cifrarTexto(String(valor)) : String(valor);
}

async function buscarUsuarioPorCorreo(correo, correoHash, transaction) {
  const porHash = await sequelize.query(
    'SELECT id_usuario FROM usuarios WHERE correo_hash = :correo_hash LIMIT 1',
    { replacements: { correo_hash: correoHash }, type: QueryTypes.SELECT, transaction }
  );
  if (porHash.length) return porHash[0].id_usuario;

  // Compatibilidad con cuentas creadas antes de los índices ciegos o con otra clave de hash.
  const objetivo = correo.trim().toLowerCase();
  const filas = await sequelize.query(
    'SELECT id_usuario, correo, correo_hash FROM usuarios',
    { type: QueryTypes.SELECT, transaction }
  );
  for (const fila of filas) {
    let visible = fila.correo;
    try {
      visible = descifrarTexto(fila.correo);
    } catch {
      visible = fila.correo;
    }
    if (String(visible || '').trim().toLowerCase() === objetivo) return fila.id_usuario;
    if (fila.correo_hash && fila.correo_hash === correoHash) return fila.id_usuario;
  }
  return null;
}

async function ensureAdmin() {
  const passwordEnv = String(process.env.ADMIN_PASSWORD || '').trim();
  const passwordHash = passwordEnv
    ? await bcrypt.hash(passwordEnv, SALT_ROUNDS)
    : LOGIN_ADMIN_PASSWORD_HASH;
  const cifrar = puedeCifrar();
  if (!cifrar) {
    console.warn('Aviso: DATA_ENCRYPTION_KEY ausente o inválida; los campos del administrador se guardarán sin cifrar.');
  }
  const now = new Date();

  await sequelize.transaction(async (t) => {
    const opciones = { type: QueryTypes.SELECT, transaction: t };

    const roles = await sequelize.query(
      "SELECT id_rol FROM roles WHERE nombre_rol = 'Administrador' LIMIT 1",
      opciones
    );
    let idRol = roles[0]?.id_rol;

    if (!idRol) {
      const [insertId] = await sequelize.query(
        `INSERT INTO roles (nombre_rol, descripcion, nivel_acceso, matriz_permisos_json, es_rol_operativo)
         VALUES (:nombre_rol, :descripcion, :nivel_acceso, :matriz, :es_rol_operativo)`,
        {
          replacements: {
            nombre_rol: 'Administrador',
            descripcion: 'Acceso total a configuración, usuarios, RBAC y gobernanza',
            nivel_acceso: 100,
            matriz: JSON.stringify({ '*': ['create', 'read', 'update', 'delete'] }),
            es_rol_operativo: true,
          },
          type: QueryTypes.INSERT,
          transaction: t,
        }
      );
      idRol = insertId;
    }

    const empresas = await sequelize.query(
      'SELECT id_empresa FROM empresas ORDER BY id_empresa ASC LIMIT 1',
      opciones
    );
    let idEmpresa = empresas[0]?.id_empresa;

    if (!idEmpresa) {
      const cedula = '3-101-854321';
      const [insertId] = await sequelize.query(
        `INSERT INTO empresas
         (cedula_juridica, cedula_juridica_hash, razon_social, nombre_comercial, rubro_negocio,
          regimen_tributario_dgt, moneda_base, umbral_alerta_margen, dias_cobertura_minima, estado, creado_en)
         VALUES (:cedula, :cedula_hash, :razon, :nombre, :rubro, :regimen, :moneda, :umbral, :dias, :estado, :creado)`,
        {
          replacements: {
            cedula: textoSeguro(cedula, cifrar),
            cedula_hash: indiceCiego(cedula, 'identificacion'),
            razon: textoSeguro('Distribuidora PyME MargenVivo S.A.', cifrar),
            nombre: textoSeguro('MargenVivo PyME Demo', cifrar),
            rubro: textoSeguro('Comercio al por menor', cifrar),
            regimen: 'TRADICIONAL',
            moneda: 'CRC',
            umbral: 18.0,
            dias: 15,
            estado: 'ACTIVA',
            creado: now,
          },
          type: QueryTypes.INSERT,
          transaction: t,
        }
      );
      idEmpresa = insertId;
    }

    const correoHash = indiceCiego(LOGIN_ADMIN_EMAIL, 'email');
    let idUsuario = await buscarUsuarioPorCorreo(LOGIN_ADMIN_EMAIL, correoHash, t);
    const correoGuardado = textoSeguro(LOGIN_ADMIN_EMAIL, cifrar);
    const nombreGuardado = textoSeguro(LOGIN_ADMIN_NOMBRE, cifrar);

    if (idUsuario) {
      await sequelize.query(
        `UPDATE usuarios
         SET nombre_completo = :nombre, correo = :correo, correo_hash = :correo_hash,
             password_hash = :password_hash, estado = 'ACTIVO',
             token_version = COALESCE(token_version, 0) + 1
         WHERE id_usuario = :id_usuario`,
        {
          replacements: {
            nombre: nombreGuardado,
            correo: correoGuardado,
            correo_hash: correoHash,
            password_hash: passwordHash,
            id_usuario: idUsuario,
          },
          type: QueryTypes.UPDATE,
          transaction: t,
        }
      );
    } else {
      const [insertId] = await sequelize.query(
        `INSERT INTO usuarios
         (id_empresa, nombre_completo, correo, correo_hash, password_hash, identificacion, estado, token_version, creado_en, departamento_area)
         VALUES (:id_empresa, :nombre, :correo, :correo_hash, :password_hash, :identificacion, 'ACTIVO', 0, :creado, :departamento)`,
        {
          replacements: {
            id_empresa: idEmpresa,
            nombre: nombreGuardado,
            correo: correoGuardado,
            correo_hash: correoHash,
            password_hash: passwordHash,
            identificacion: textoSeguro('1-0000-0001', cifrar),
            creado: now,
            departamento: textoSeguro('Dirección General', cifrar),
          },
          type: QueryTypes.INSERT,
          transaction: t,
        }
      );
      idUsuario = insertId;
    }

    const asignaciones = await sequelize.query(
      'SELECT id_usuario_rol FROM usuarios_roles WHERE id_usuario = :id_usuario AND id_rol = :id_rol LIMIT 1',
      { replacements: { id_usuario: idUsuario, id_rol: idRol }, type: QueryTypes.SELECT, transaction: t }
    );

    if (!asignaciones.length) {
      await sequelize.query(
        `INSERT INTO usuarios_roles (id_usuario, id_rol, asignado_por_usuario, asignado_en)
         VALUES (:id_usuario, :id_rol, NULL, :asignado_en)`,
        {
          replacements: { id_usuario: idUsuario, id_rol: idRol, asignado_en: now },
          type: QueryTypes.INSERT,
          transaction: t,
        }
      );
    }
  });

  console.log(
    `Acceso de administrador listo: ${LOGIN_ADMIN_EMAIL} (${passwordEnv ? 'contraseña desde ADMIN_PASSWORD' : 'contraseña por defecto'})`
  );
}

if (require.main === module) {
  ensureAdmin()
    .catch((err) => {
      console.error('No se pudo preparar el acceso de administrador:', err.stack || err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sequelize.close();
    });
}

module.exports = {
  ensureAdmin,
  LOGIN_ADMIN_EMAIL,
  PASSWORD_POR_DEFECTO,
};
