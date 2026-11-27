'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('empresas', {
      id_empresa: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      cedula_juridica: {
        type: Sequelize.STRING(30),
        allowNull: false,
        unique: true,
      },
      razon_social: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      nombre_comercial: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      rubro_negocio: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      regimen_tributario_dgt: {
        type: Sequelize.ENUM('TRADICIONAL', 'SIMPLIFICADO', 'EXENTO'),
        allowNull: false,
        defaultValue: 'TRADICIONAL',
      },
      moneda_base: {
        type: Sequelize.ENUM('CRC', 'USD'),
        allowNull: false,
        defaultValue: 'CRC',
      },
      umbral_alerta_margen: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 15.00,
      },
      dias_cobertura_minima: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 15,
      },
      estado: {
        type: Sequelize.ENUM('ACTIVA', 'INACTIVA', 'SUSPENDIDA'),
        allowNull: false,
        defaultValue: 'ACTIVA',
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('empresas', ['estado'], { name: 'idx_empresas_estado' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('empresas');
  },
};
