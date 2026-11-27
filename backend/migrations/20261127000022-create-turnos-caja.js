'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('turnos_caja', {
      id_turno: {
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
      id_sucursal: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'sucursales', key: 'id_sucursal' },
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
      fecha_apertura: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      fecha_cierre: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      monto_apertura_crc: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0.00,
      },
      monto_cierre_crc: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: true,
      },
      estado: {
        type: Sequelize.ENUM('ABIERTA', 'CERRADA'),
        allowNull: false,
        defaultValue: 'ABIERTA',
      },
    });

    await queryInterface.addIndex('turnos_caja', ['id_empresa', 'id_sucursal', 'estado'], {
      name: 'idx_turnos_empresa_sucursal_estado',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('turnos_caja');
  },
};
