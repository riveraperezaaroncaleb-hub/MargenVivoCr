'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('overrides_cambiarios', {
      id_override: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_indicador: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'indicadores_economicos', key: 'id_indicador' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
        allowNull: false,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      tc_oficial_venta: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      tc_override_venta: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      diferencial_crc: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      motivo: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      url_respaldo: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      hash_sha256: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('overrides_cambiarios', ['id_empresa', 'creado_en'], {
      name: 'idx_overrides_empresa_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('overrides_cambiarios');
  },
};
