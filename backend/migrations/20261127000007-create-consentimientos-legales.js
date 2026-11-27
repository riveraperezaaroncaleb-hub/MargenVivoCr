'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('consentimientos_legales', {
      id_consentimiento: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      version_terminos: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      version_privacidad: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      acepto_terminos: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      acepto_privacidad: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      hash_probatorio_sha256: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      ip_registro: {
        type: Sequelize.STRING(45),
        allowNull: true,
      },
      fecha_aceptacion: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('consentimientos_legales', ['id_usuario'], {
      name: 'idx_consentimientos_usuario',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('consentimientos_legales');
  },
};
