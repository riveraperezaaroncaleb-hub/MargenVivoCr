'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('composicion_items', {
      id_composicion: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      item_padre_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'items_catalogo', key: 'id_item' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      item_insumo_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'items_catalogo', key: 'id_item' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      cantidad_requerida: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
      },
      unidad_medida: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
    });

    await queryInterface.addIndex('composicion_items', ['item_padre_id', 'item_insumo_id'], {
      unique: true,
      name: 'uq_composicion_padre_insumo',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('composicion_items');
  },
};
