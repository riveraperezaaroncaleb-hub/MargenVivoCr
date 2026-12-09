'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('terceros').catch(() => ({}));
    if (!cols.estado) {
      await queryInterface.addColumn('terceros', 'estado', {
        type: Sequelize.ENUM('ACTIVO', 'INACTIVO'),
        allowNull: false,
        defaultValue: 'ACTIVO',
      });
    }
  },
  async down(queryInterface) {
    const cols = await queryInterface.describeTable('terceros').catch(() => ({}));
    if (cols.estado) await queryInterface.removeColumn('terceros', 'estado').catch(() => {});
  },
};
