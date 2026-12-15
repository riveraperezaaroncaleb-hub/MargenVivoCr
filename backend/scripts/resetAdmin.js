'use strict';

require('dotenv').config();
const readline = require('readline');
const bcrypt = require('bcrypt');
const { sequelize, Empresa, Rol, Usuario, UsuarioRol } = require('../models');
const { indiceCiego } = require('../utils/fieldCrypto');

const SALT_ROUNDS = 10;

function leerArgs(argv) {
  const args = {};
  for (const item of argv.slice(2)) {
    if (!item.startsWith('--')) continue;
    const eq = item.indexOf('=');
    if (eq === -1) {
      args[item.slice(2)] = 'true';
    } else {
      args[item.slice(2, eq)] = item.slice(eq + 1);
    }
  }
  return args;
}

function preguntar(rl, texto) {
  return new Promise((resolve) => rl.question(texto, (respuesta) => resolve(respuesta.trim())));
}

async function obtenerEntradas(args) {
  const emailArg = (args.email || process.env.ADMIN_EMAIL || '').trim();
  const nombreArg = (args.nombre || process.env.ADMIN_NAME || '').trim();
  const passwordArg = args.password || process.env.SEED_PASSWORD_PLANO || '';

  if (emailArg && passwordArg) {
    return {
      correo: emailArg.toLowerCase(),
      nombre: nombreArg || 'Administrador Principal',
      password: passwordArg,
    };
  }

  if (!process.stdin.isTTY) {
    throw new Error('Modo no interactivo requiere --email=... y --password=... (o ADMIN_EMAIL y SEED_PASSWORD_PLANO).');
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const correo = (emailArg || (await preguntar(rl, 'Correo del nuevo Administrador: '))).toLowerCase();
    const nombre = nombreArg || (await preguntar(rl, 'Nombre completo (ej. Admin Principal): ')) || 'Administrador Principal';
    const password = passwordArg || (await preguntar(rl, 'Contraseña nueva (mínimo 12 caracteres): '));
    return { correo, nombre, password };
  } finally {
    rl.close();
  }
}

async function main() {
  const args = leerArgs(process.argv);

  try {
    const { correo, nombre, password } = await obtenerEntradas(args);

    if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      console.error('Correo inválido.');
      process.exitCode = 1;
      return;
    }

    if (!password || password.length < 12) {
      console.error('La contraseña debe tener al menos 12 caracteres.');
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const now = new Date();

    await sequelize.transaction(async (t) => {
      const [rolAdmin] = await Rol.findOrCreate({
        where: { nombre_rol: 'Administrador' },
        defaults: {
          nombre_rol: 'Administrador',
          descripcion: 'Acceso total a configuración, usuarios, RBAC y gobernanza',
          nivel_acceso: 100,
          matriz_permisos_json: { '*': ['create', 'read', 'update', 'delete'] },
          es_rol_operativo: true,
        },
        transaction: t,
      });

      let empresa = await Empresa.findOne({ transaction: t });
      if (!empresa) {
        [empresa] = await Empresa.findOrCreate({
          where: { cedula_juridica_hash: indiceCiego('3-101-854321', 'identificacion') },
          defaults: {
            cedula_juridica: '3-101-854321',
            razon_social: 'Distribuidora PyME MargenVivo S.A.',
            nombre_comercial: 'MargenVivo PyME Demo',
            rubro_negocio: 'Comercio al por menor',
            regimen_tributario_dgt: 'TRADICIONAL',
            moneda_base: 'CRC',
            umbral_alerta_margen: 18.0,
            dias_cobertura_minima: 15,
            estado: 'ACTIVA',
            creado_en: now,
          },
          transaction: t,
        });
      }

      const asignacionesPrevias = await UsuarioRol.findAll({
        where: { id_rol: rolAdmin.id_rol },
        transaction: t,
      });
      const adminIds = [...new Set(asignacionesPrevias.map((a) => a.id_usuario))];

      if (adminIds.length > 0) {
        await UsuarioRol.destroy({ where: { id_rol: rolAdmin.id_rol }, transaction: t });
        for (const idUsuario of adminIds) {
          try {
            await Usuario.destroy({ where: { id_usuario: idUsuario }, transaction: t });
          } catch {
            // Si el usuario tiene registros contables/bitácora ligados por FK, se desactiva para impedir acceso
            await Usuario.update(
              { estado: 'INACTIVO' },
              { where: { id_usuario: idUsuario }, transaction: t }
            );
          }
        }
      }

      const correoHash = indiceCiego(correo, 'email');
      const existente = await Usuario.findOne({ where: { correo_hash: correoHash }, transaction: t });
      let nuevoAdmin;
      if (existente) {
        await existente.update(
          {
            nombre_completo: nombre,
            correo,
            password_hash: passwordHash,
            estado: 'ACTIVO',
          },
          { transaction: t }
        );
        nuevoAdmin = existente;
      } else {
        nuevoAdmin = await Usuario.create(
          {
            id_empresa: empresa.id_empresa,
            nombre_completo: nombre,
            correo,
            password_hash: passwordHash,
            identificacion: '1-0000-0001',
            estado: 'ACTIVO',
            creado_en: now,
            departamento_area: 'Dirección General',
          },
          { transaction: t }
        );
      }

      await UsuarioRol.findOrCreate({
        where: { id_usuario: nuevoAdmin.id_usuario, id_rol: rolAdmin.id_rol },
        defaults: {
          id_usuario: nuevoAdmin.id_usuario,
          id_rol: rolAdmin.id_rol,
          asignado_por_usuario: null,
          asignado_en: now,
        },
        transaction: t,
      });
    });

    console.log(`Administrador anterior eliminado/desactivado y nuevo Administrador creado: ${correo}`);
  } finally {
    await sequelize.close();
  }
}

main().catch((err) => {
  console.error('Error al restablecer el Administrador:', err.message);
  process.exit(1);
});
