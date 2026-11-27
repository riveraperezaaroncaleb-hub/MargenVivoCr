'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('detalle_ventas', {
      id_detalle_venta: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_venta: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'ventas', key: 'id_venta' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      id_item: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'items_catalogo', key: 'id_item' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      cantidad: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      precio_unitario: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      costo_unitario_momento: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      subtotal_linea: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
      margen_linea: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
    });

    await queryInterface.addIndex('detalle_ventas', ['id_venta'], { name: 'idx_det_venta' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('detalle_ventas');
  },
};
