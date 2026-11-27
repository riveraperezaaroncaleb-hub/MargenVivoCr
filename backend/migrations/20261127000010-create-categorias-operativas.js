'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categorias_operativas', {
      id_categoria: {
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
      nombre: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      tipo: {
        type: Sequelize.ENUM('INGRESO', 'GASTO', 'INV'),
        allowNull: false,
      },
      presupuesto_mensual: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      umbral_desviacion_pct: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 15.00,
      },
    });

    await queryInterface.addIndex('categorias_operativas', ['id_empresa', 'nombre'], {
      unique: true,
      name: 'uq_categorias_empresa_nombre',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('categorias_operativas');
  },
};
