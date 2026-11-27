'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('usuarios', {
      id_usuario: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_empresa: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'empresas', key: 'id_empresa' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      nombre_completo: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      correo: {
        type: Sequelize.STRING(150),
        allowNull: false,
        unique: true,
      },
      password_hash: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      identificacion: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      estado: {
        type: Sequelize.ENUM('ACTIVO', 'INACTIVO', 'BLOQUEADO', 'ANONIMIZADO'),
        allowNull: false,
        defaultValue: 'ACTIVO',
      },
      ultimo_acceso: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      departamento_area: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
    });

    await queryInterface.addIndex('usuarios', ['id_empresa'], { name: 'idx_usuarios_empresa' });
    await queryInterface.addIndex('usuarios', ['estado'], { name: 'idx_usuarios_estado' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('usuarios');
  },
};
