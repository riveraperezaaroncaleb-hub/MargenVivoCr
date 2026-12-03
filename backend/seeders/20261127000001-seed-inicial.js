'use strict';

const bcrypt = require('bcrypt');
const { Empresa, Sucursal, Rol, Usuario, UsuarioRol } = require('../models');
const { indiceCiego } = require('../utils/fieldCrypto');

const PASSWORD_PLANO = process.env.SEED_PASSWORD_PLANO;
const SALT_ROUNDS = 10;

if (!PASSWORD_PLANO || PASSWORD_PLANO.length < 12) {
  throw new Error('Defina SEED_PASSWORD_PLANO con al menos 12 caracteres antes de ejecutar seeders');
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up() {
    const now = new Date();

    const rolesSeed = [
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

    const roleMap = {};
    for (const r of rolesSeed) {
      const [rol] = await Rol.findOrCreate({
        where: { nombre_rol: r.nombre_rol },
        defaults: r,
      });
      roleMap[r.nombre_rol] = rol.id_rol;
    }

    const [empresa] = await Empresa.findOrCreate({
      where: { cedula_juridica_hash: indiceCiego('3-101-854321', 'identificacion') },
      defaults: {
        cedula_juridica: '3-101-854321',
        razon_social: 'Distribuidora PyME MargenVivo S.A.',
        nombre_comercial: 'MargenVivo PyME Demo',
        rubro_negocio: 'Comercio al por menor',
        regimen_tributario_dgt: 'TRADICIONAL',
        moneda_base: 'CRC',
        umbral_alerta_margen: 18.00,
        dias_cobertura_minima: 15,
        estado: 'ACTIVA',
        creado_en: now,
      },
    });

    await Sucursal.findOrCreate({
      where: { id_empresa: empresa.id_empresa, codigo_sucursal: 'SUC-01' },
      defaults: {
        id_empresa: empresa.id_empresa,
        codigo_sucursal: 'SUC-01',
        nombre: 'Sucursal Central San José',
        ubicacion: 'San José, Costa Rica',
        activa: true,
      },
    });

    const passwordHash = await bcrypt.hash(PASSWORD_PLANO, SALT_ROUNDS);

    const usuariosSeed = [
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

    for (const u of usuariosSeed) {
      const [usuario] = await Usuario.findOrCreate({
        where: { correo_hash: indiceCiego(u.correo, 'email') },
        defaults: {
          id_empresa: empresa.id_empresa,
          nombre_completo: u.nombre_completo,
          correo: u.correo,
          password_hash: passwordHash,
          identificacion: u.identificacion,
          estado: 'ACTIVO',
          creado_en: now,
          departamento_area: u.departamento_area,
        },
      });

      await UsuarioRol.findOrCreate({
        where: { id_usuario: usuario.id_usuario, id_rol: roleMap[u.rol] },
        defaults: {
          id_usuario: usuario.id_usuario,
          id_rol: roleMap[u.rol],
          asignado_por_usuario: null,
          asignado_en: now,
        },
      });
    }
  },

  async down() {
    await UsuarioRol.destroy({ where: {} });
    await Usuario.destroy({ where: {} });
    await Sucursal.destroy({ where: {} });
    await Empresa.destroy({ where: {} });
    await Rol.destroy({ where: {} });
  },
};
