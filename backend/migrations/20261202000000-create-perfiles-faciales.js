'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('perfiles_faciales', {
      id_perfil_facial: {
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
        onDelete: 'CASCADE',
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      nombre: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      descriptor: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      consentimiento_biometrico: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      version_consentimiento: {
        type: Sequelize.STRING(30),
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      actualizado_en: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('perfiles_faciales', ['id_empresa'], {
      name: 'idx_perfiles_faciales_empresa',
    });
    await queryInterface.addIndex('perfiles_faciales', ['id_usuario'], {
      name: 'idx_perfiles_faciales_usuario',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('perfiles_faciales');
  },
};
