'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ventas', {
      id_venta: {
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
      id_cliente: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'terceros', key: 'id_tercero' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      numero_comprobante: {
        type: Sequelize.STRING(60),
        allowNull: false,
      },
      turno_caja: {
        type: Sequelize.STRING(40),
        allowNull: true,
      },
      fecha_venta: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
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
      descuento_aplicado_pct: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      impuestos: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      total_venta: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
      costo_total_operativo: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      margen_neto_calculado: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      porcentaje_margen: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
    });

    await queryInterface.addIndex('ventas', ['id_empresa', 'fecha_venta'], {
      name: 'idx_ventas_empresa_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ventas');
  },
};
