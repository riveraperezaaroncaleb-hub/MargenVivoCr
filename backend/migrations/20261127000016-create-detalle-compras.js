'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('detalle_compras', {
      id_detalle_compra: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_compra: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'compras_proveedores', key: 'id_compra' },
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
      costo_unitario_compra: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      subtotal_linea: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
    });

    await queryInterface.addIndex('detalle_compras', ['id_compra'], { name: 'idx_det_compra' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('detalle_compras');
  },
};
