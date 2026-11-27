'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sucursales', {
      id_sucursal: {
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
      codigo_sucursal: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      nombre: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      ubicacion: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      activa: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    });

    await queryInterface.addIndex('sucursales', ['id_empresa', 'codigo_sucursal'], {
      unique: true,
      name: 'uq_sucursales_empresa_codigo',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('sucursales');
  },
};
