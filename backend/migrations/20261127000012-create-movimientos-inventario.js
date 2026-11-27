'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('movimientos_inventario', {
      id_movimiento: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_item: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'items_catalogo', key: 'id_item' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      tipo_movimiento: {
        type: Sequelize.ENUM('ENTRADA', 'SALIDA', 'AJUSTE'),
        allowNull: false,
      },
      cantidad: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      stock_anterior: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      stock_resultante: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      costo_unitario_historico: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      motivo_auditoria: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      fecha_movimiento: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('movimientos_inventario', ['id_item', 'fecha_movimiento'], {
      name: 'idx_mov_item_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('movimientos_inventario');
  },
};
