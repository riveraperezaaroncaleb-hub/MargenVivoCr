'use strict';

require('dotenv').config();
const { sequelize, Empresa, Rol, Usuario, UsuarioRol } = require('../models');
const { indiceCiego } = require('../utils/fieldCrypto');

const LOGIN_ADMIN_EMAIL = 'admin@margenvivo.cr';
const LOGIN_ADMIN_NOMBRE = 'Administrador Principal';
// Hash bcrypt de la contraseña de acceso único del administrador (no se guarda en texto plano).
const LOGIN_ADMIN_PASSWORD_HASH = '$2b$10$HZBlLZkbR1Orb4gCmdJ3tuS1zmcgCGwry7vw2m3IsZKMouwT/Mr/C';

async function ensureLoginAdmin() {
  const passwordHash = process.env.LOGIN_ADMIN_PASSWORD_HASH || LOGIN_ADMIN_PASSWORD_HASH;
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

    let empresa = await Empresa.findOne({
      order: [['id_empresa', 'ASC']],
      transaction: t,
    });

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

    const correoHash = indiceCiego(LOGIN_ADMIN_EMAIL, 'email');
    const existente = await Usuario.scope('withPassword').findOne({
      where: { correo_hash: correoHash },
      transaction: t,
    });

    let administrador;
    if (existente) {
      await existente.update(
        {
          nombre_completo: LOGIN_ADMIN_NOMBRE,
          correo: LOGIN_ADMIN_EMAIL,
          password_hash: passwordHash,
          estado: 'ACTIVO',
          token_version: (existente.token_version || 0) + 1,
        },
        { transaction: t }
      );
      administrador = existente;
    } else {
      administrador = await Usuario.create(
        {
          id_empresa: empresa.id_empresa,
          nombre_completo: LOGIN_ADMIN_NOMBRE,
          correo: LOGIN_ADMIN_EMAIL,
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
      where: { id_usuario: administrador.id_usuario, id_rol: rolAdmin.id_rol },
      defaults: {
        id_usuario: administrador.id_usuario,
        id_rol: rolAdmin.id_rol,
        asignado_por_usuario: null,
        asignado_en: now,
      },
      transaction: t,
    });
  });

  console.log(`Acceso de administrador listo: ${LOGIN_ADMIN_EMAIL}`);
}

if (require.main === module) {
  ensureLoginAdmin()
    .catch((err) => {
      console.error('No se pudo preparar el acceso de administrador:', err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sequelize.close();
    });
}

module.exports = { ensureLoginAdmin, LOGIN_ADMIN_EMAIL };
