'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('gastos_operativos', {
      id_gasto: {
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
      id_proveedor: {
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
      descripcion: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      monto: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
      },
      moneda: {
        type: Sequelize.ENUM('CRC', 'USD'),
        allowNull: false,
        defaultValue: 'CRC',
      },
      fecha_gasto: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      es_recurrente: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      estado_reconciliacion: {
        type: Sequelize.ENUM('PENDIENTE', 'CONCILIADO', 'OBSERVADO'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      url_respaldo_archivo: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
    });

    await queryInterface.addIndex('gastos_operativos', ['id_empresa', 'fecha_gasto'], {
      name: 'idx_gastos_empresa_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('gastos_operativos');
  },
};
