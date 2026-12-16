'use strict';

require('dotenv').config();
const bcrypt = require('bcrypt');
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { cifrarTexto, descifrarTexto, indiceCiego } = require('../utils/fieldCrypto');

const PASSWORD_DEMO_POR_DEFECTO = 'iNZ8Z%*5nHgieaS8';
const SALT_ROUNDS = 10;

const ROLES_DEMO = [
  {
    nombre_rol: 'Administrador',
    descripcion: 'Acceso total a configuración, usuarios, RBAC y gobernanza',
    nivel_acceso: 100,
    matriz_permisos_json: { '*': ['create', 'read', 'update', 'delete'] },
    es_rol_operativo: true,
  },
  {
    nombre_rol: 'Colaborador',
    descripcion: 'Operación diaria de catálogo, ventas, compras y márgenes',
    nivel_acceso: 50,
    matriz_permisos_json: { operaciones: ['create', 'read', 'update'], indicadores: ['read'] },
    es_rol_operativo: true,
  },
  {
    nombre_rol: 'Auditor',
    descripcion: 'Lectura de bitácoras, consentimientos Ley 8968 y reportes',
    nivel_acceso: 40,
    matriz_permisos_json: { auditoria: ['read'], gobernanza: ['read'], reportes: ['read'] },
    es_rol_operativo: false,
  },
  {
    nombre_rol: 'Cliente',
    descripcion: 'Consulta de estado, documentos y portal de cliente',
    nivel_acceso: 10,
    matriz_permisos_json: { perfil: ['read', 'update'], gobernanza: ['create'] },
    es_rol_operativo: false,
  },
];

const USUARIOS_DEMO = [
  {
    correo: 'admin@margenvivo.cr',
    nombre_completo: 'Carlos Admin Principal',
    identificacion: '1-1456-0789',
    departamento_area: 'Dirección General',
    rol: 'Administrador',
  },
  {
    correo: 'colaborador@margenvivo.cr',
    nombre_completo: 'Laura Colaboradora Ventas',
    identificacion: '1-1589-0234',
    departamento_area: 'Operaciones',
    rol: 'Colaborador',
  },
  {
    correo: 'auditor@margenvivo.cr',
    nombre_completo: 'Marco Auditor Cumplimiento',
    identificacion: '2-0678-0456',
    departamento_area: 'Cumplimiento y Auditoría',
    rol: 'Auditor',
  },
  {
    correo: 'cliente@margenvivo.cr',
    nombre_completo: 'Sofía Cliente Demo',
    identificacion: '1-1722-0911',
    departamento_area: 'Externo',
    rol: 'Cliente',
  },
];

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

async function ensureDemoAccess() {
  const passwordDemo = String(
    process.env.VITE_DEMO_PASSWORD || process.env.SEED_PASSWORD_PLANO || PASSWORD_DEMO_POR_DEFECTO
  ).trim();
  if (!passwordDemo) {
    throw new Error('La contraseña demo está vacía');
  }

  const passwordHash = await bcrypt.hash(passwordDemo, SALT_ROUNDS);
  const cifrar = puedeCifrar();
  if (!cifrar) {
    console.warn('Aviso: DATA_ENCRYPTION_KEY ausente o inválida; los campos demo se guardarán sin cifrar.');
  }
  const now = new Date();

  await sequelize.transaction(async (t) => {
    const opciones = { type: QueryTypes.SELECT, transaction: t };
    const rolesPorNombre = {};

    for (const rol of ROLES_DEMO) {
      const existentes = await sequelize.query(
        'SELECT id_rol FROM roles WHERE nombre_rol = :nombre_rol LIMIT 1',
        { replacements: { nombre_rol: rol.nombre_rol }, type: QueryTypes.SELECT, transaction: t }
      );
      if (existentes.length) {
        rolesPorNombre[rol.nombre_rol] = existentes[0].id_rol;
        continue;
      }
      const [insertId] = await sequelize.query(
        `INSERT INTO roles (nombre_rol, descripcion, nivel_acceso, matriz_permisos_json, es_rol_operativo)
         VALUES (:nombre_rol, :descripcion, :nivel_acceso, :matriz, :es_rol_operativo)`,
        {
          replacements: {
            nombre_rol: rol.nombre_rol,
            descripcion: rol.descripcion,
            nivel_acceso: rol.nivel_acceso,
            matriz: JSON.stringify(rol.matriz_permisos_json),
            es_rol_operativo: rol.es_rol_operativo,
          },
          type: QueryTypes.INSERT,
          transaction: t,
        }
      );
      rolesPorNombre[rol.nombre_rol] = insertId;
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

    for (const usuarioDemo of USUARIOS_DEMO) {
      const correo = usuarioDemo.correo;
      const correoHash = indiceCiego(correo, 'email');
      let idUsuario = await buscarUsuarioPorCorreo(correo, correoHash, t);
      const correoGuardado = textoSeguro(correo, cifrar);
      const nombreGuardado = textoSeguro(usuarioDemo.nombre_completo, cifrar);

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
              identificacion: textoSeguro(usuarioDemo.identificacion, cifrar),
              creado: now,
              departamento: textoSeguro(usuarioDemo.departamento_area, cifrar),
            },
            type: QueryTypes.INSERT,
            transaction: t,
          }
        );
        idUsuario = insertId;
      }

      const idRol = rolesPorNombre[usuarioDemo.rol];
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
    }
  });

  console.log(`Acceso demo listo para ${USUARIOS_DEMO.length} paneles.`);
}

if (require.main === module) {
  ensureDemoAccess()
    .catch((err) => {
      console.error('No se pudo preparar el acceso demo:', err.stack || err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sequelize.close();
    });
}

module.exports = { ensureDemoAccess, USUARIOS_DEMO };
