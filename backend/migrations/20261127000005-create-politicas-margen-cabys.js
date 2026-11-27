'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('politicas_margen_cabys', {
      id_politica: {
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
      codigo_cabys_familia: {
        type: Sequelize.STRING(13),
        allowNull: false,
      },
      nombre_familia: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      margen_minimo_pct: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
      },
      margen_objetivo_pct: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
      },
      dias_runway_minimo: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 15,
      },
      activo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    });

    await queryInterface.addIndex('politicas_margen_cabys', ['id_empresa', 'codigo_cabys_familia'], {
      unique: true,
      name: 'uq_politicas_empresa_cabys',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('politicas_margen_cabys');
  },
};
