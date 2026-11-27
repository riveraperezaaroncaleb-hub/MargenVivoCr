'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('compras_proveedores', {
      id_compra: {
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
      id_proveedor: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'terceros', key: 'id_tercero' },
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
      numero_factura: {
        type: Sequelize.STRING(60),
        allowNull: false,
      },
      clave_numerica_hacienda: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      fecha_emision: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      moneda: {
        type: Sequelize.ENUM('CRC', 'USD'),
        allowNull: false,
        defaultValue: 'CRC',
      },
      tipo_cambio_aplicado: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
        defaultValue: 1.0000,
      },
      subtotal: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
      impuestos: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      total_compra: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
      origen_registro: {
        type: Sequelize.ENUM('XML', 'IA', 'MANUAL'),
        allowNull: false,
        defaultValue: 'MANUAL',
      },
      url_respaldo_archivo: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
    });

    await queryInterface.addIndex('compras_proveedores', ['id_empresa', 'fecha_emision'], {
      name: 'idx_compras_empresa_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('compras_proveedores');
  },
};
