'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ejecuciones_n8n', {
      id_ejecucion_n8n: {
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
      workflow_codigo: {
        type: Sequelize.ENUM('WF-01', 'WF-02', 'WF-03'),
        allowNull: false,
      },
      nombre_workflow: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      disparador: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      estado: {
        type: Sequelize.ENUM('EXITOSO', 'FALLIDO'),
        allowNull: false,
      },
      latencia_ms: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      resumen_resultado: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      ejecutada_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('ejecuciones_n8n', ['id_empresa', 'workflow_codigo', 'ejecutada_en'], {
      name: 'idx_n8n_empresa_wf_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ejecuciones_n8n');
  },
};
