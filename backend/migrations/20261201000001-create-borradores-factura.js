'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('borradores_factura', {
      id_borrador: {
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
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      numero_factura: { type: Sequelize.STRING(60), allowNull: true },
      emisor: { type: Sequelize.STRING(180), allowNull: true },
      identificacion_emisor: { type: Sequelize.STRING(30), allowNull: true },
      fecha_emision: { type: Sequelize.DATEONLY, allowNull: true },
      moneda: { type: Sequelize.ENUM('CRC', 'USD'), allowNull: false, defaultValue: 'CRC' },
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      impuestos: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      lineas: { type: Sequelize.JSON, allowNull: false, defaultValue: [] },
      estado: {
        type: Sequelize.ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      origen_archivo: { type: Sequelize.STRING(255), allowNull: true },
      diagnostico_ia: { type: Sequelize.TEXT, allowNull: true },
      proveedor_modelo: { type: Sequelize.STRING(80), allowNull: true },
      fecha_creacion: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('borradores_factura', ['id_empresa', 'estado'], {
      name: 'idx_borrador_empresa_estado',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('borradores_factura');
  },
};
