'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const ventaCols = await queryInterface.describeTable('ventas').catch(() => ({}));
    if (!ventaCols.estado) {
      await queryInterface.addColumn('ventas', 'estado', {
        type: Sequelize.ENUM('ACTIVA', 'ANULADA'),
        allowNull: false,
        defaultValue: 'ACTIVA',
      });
    }
    if (!ventaCols.anulada_en) {
      await queryInterface.addColumn('ventas', 'anulada_en', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
    if (!ventaCols.motivo_anulacion) {
      await queryInterface.addColumn('ventas', 'motivo_anulacion', {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }

    const compraCols = await queryInterface.describeTable('compras_proveedores').catch(() => ({}));
    if (!compraCols.estado) {
      await queryInterface.addColumn('compras_proveedores', 'estado', {
        type: Sequelize.ENUM('ACTIVA', 'ANULADA'),
        allowNull: false,
        defaultValue: 'ACTIVA',
      });
    }
    if (!compraCols.anulada_en) {
      await queryInterface.addColumn('compras_proveedores', 'anulada_en', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
    if (!compraCols.motivo_anulacion) {
      await queryInterface.addColumn('compras_proveedores', 'motivo_anulacion', {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }

    const gastoCols = await queryInterface.describeTable('gastos_operativos').catch(() => ({}));
    if (!gastoCols.estado) {
      await queryInterface.addColumn('gastos_operativos', 'estado', {
        type: Sequelize.ENUM('ACTIVO', 'ANULADO'),
        allowNull: false,
        defaultValue: 'ACTIVO',
      });
    }
    if (!gastoCols.anulado_en) {
      await queryInterface.addColumn('gastos_operativos', 'anulado_en', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
    if (!gastoCols.motivo_anulacion) {
      await queryInterface.addColumn('gastos_operativos', 'motivo_anulacion', {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const tables = [
      { t: 'ventas', cols: ['estado', 'anulada_en', 'motivo_anulacion'] },
      { t: 'compras_proveedores', cols: ['estado', 'anulada_en', 'motivo_anulacion'] },
      { t: 'gastos_operativos', cols: ['estado', 'anulado_en', 'motivo_anulacion'] },
    ];
    for (const { t, cols } of tables) {
      const desc = await queryInterface.describeTable(t).catch(() => ({}));
      for (const c of cols) {
        if (desc[c]) await queryInterface.removeColumn(t, c).catch(() => {});
      }
    }
  },
};
