'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('alertas_anomalias', {
      id_alerta: {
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
      id_item: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'items_catalogo', key: 'id_item' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      id_gasto: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'gastos_operativos', key: 'id_gasto' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      id_venta: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'ventas', key: 'id_venta' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      id_ejecucion_ia: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'bitacora_agentes_ia', key: 'id_ejecucion' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tipo_alerta: {
        type: Sequelize.ENUM('FUGA', 'MARGEN', 'RUNWAY'),
        allowNull: false,
      },
      severidad: {
        type: Sequelize.ENUM('BAJA', 'MEDIA', 'ALTA', 'CRITICA'),
        allowNull: false,
        defaultValue: 'MEDIA',
      },
      impacto_economico_estimado: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      diagnostico_detalle: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      estado: {
        type: Sequelize.ENUM('ABIERTA', 'EN_REVISION', 'RESUELTA'),
        allowNull: false,
        defaultValue: 'ABIERTA',
      },
      resuelta_por: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      justificacion_cierre: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      creada_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      resuelta_en: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('alertas_anomalias', ['id_empresa', 'estado'], {
      name: 'idx_alertas_empresa_estado',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('alertas_anomalias');
  },
};
