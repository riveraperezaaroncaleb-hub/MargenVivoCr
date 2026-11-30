'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('password_reset_tokens', {
      id_token: {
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
      token_hash: {
        type: Sequelize.STRING(64),
        allowNull: false,
        unique: true,
      },
      expira_en: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      usado_en: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      ip_solicitud: {
        type: Sequelize.STRING(45),
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('password_reset_tokens', ['id_usuario'], {
      name: 'idx_password_reset_usuario',
    });
    await queryInterface.addIndex('password_reset_tokens', ['expira_en'], {
      name: 'idx_password_reset_expira',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('password_reset_tokens');
  },
};
