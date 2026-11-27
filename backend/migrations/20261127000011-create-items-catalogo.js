'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('items_catalogo', {
      id_item: {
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
      id_categoria: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'categorias_operativas', key: 'id_categoria' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      sku: {
        type: Sequelize.STRING(60),
        allowNull: false,
        unique: true,
      },
      codigo_cabys: {
        type: Sequelize.STRING(13),
        allowNull: false,
      },
      nombre: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      tipo_item: {
        type: Sequelize.ENUM('PRODUCTO', 'INSUMO', 'SERVICIO'),
        allowNull: false,
        defaultValue: 'PRODUCTO',
      },
      unidad_medida: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'Unid',
      },
      precio_venta_actual: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0.0000,
      },
      costo_promedio_ponderado: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0.0000,
      },
      stock_actual: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0.0000,
      },
      stock_minimo: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0.0000,
      },
      dias_cobertura_estimados: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      activo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    });

    await queryInterface.addIndex('items_catalogo', ['id_empresa'], { name: 'idx_items_empresa' });
    await queryInterface.addIndex('items_catalogo', ['codigo_cabys'], { name: 'idx_items_cabys' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('items_catalogo');
  },
};
