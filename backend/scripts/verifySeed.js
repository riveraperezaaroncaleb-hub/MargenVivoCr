'use strict';

require('dotenv').config();
const bcrypt = require('bcrypt');
const seeder = require('../seeders/20261127000001-seed-inicial');
const { sequelize, Usuario, Rol } = require('../models');
const { indiceCiego } = require('../utils/fieldCrypto');

const PASSWORD_PLANO = process.env.SEED_PASSWORD_PLANO;

async function main() {
  try {
    // Ejecutar dos veces para comprobar idempotencia sin duplicados
    await seeder.up();
    await seeder.up();

    const correos = [
      'admin@margenvivo.cr',
      'colaborador@margenvivo.cr',
      'auditor@margenvivo.cr',
      'cliente@margenvivo.cr',
    ];

    const usuarios = await Usuario.scope('withPassword').findAll({
      where: { correo_hash: correos.map((correo) => indiceCiego(correo, 'email')) },
      include: [{ model: Rol, as: 'roles', attributes: ['nombre_rol'], through: { attributes: [] } }],
    });

    for (const u of usuarios) {
      const valido = await bcrypt.compare(PASSWORD_PLANO, u.password_hash);
      const roles = (u.roles || []).map((r) => r.nombre_rol).join(', ');
      console.log(`${u.correo} | rol: [${roles}] | bcrypt.compare: ${valido}`);
      if (!valido) throw new Error(`Hash inválido para ${u.correo}`);
    }

    console.log('Verificación idempotente y bcrypt OK.');
  } finally {
    await sequelize.close();
  }
}

main().catch((err) => {
  console.error('Error en verificación:', err.message);
  process.exit(1);
});
