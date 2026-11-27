'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('indicadores_economicos', {
      id_indicador: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_empresa: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'empresas', key: 'id_empresa' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      fuente: {
        type: Sequelize.STRING(60),
        allowNull: false,
        defaultValue: 'BCCR',
      },
      fecha_referencia: {
        type: Sequelize.DATEONLY,
        allowNull: false,
        unique: true,
      },
      tipo_cambio_compra: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      tipo_cambio_venta: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      es_override_manual: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      id_usuario_override: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      justificacion_override: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      estado_sincronizacion: {
        type: Sequelize.ENUM('SINCRONIZADO', 'MANUAL', 'ERROR'),
        allowNull: false,
        defaultValue: 'SINCRONIZADO',
      },
      consultado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('indicadores_economicos', ['id_empresa'], {
      name: 'idx_indicadores_empresa',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('indicadores_economicos');
  },
};
