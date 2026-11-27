'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('solicitudes_eliminacion_datos', {
      id_solicitud: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      motivo: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      estado: {
        type: Sequelize.ENUM('PENDIENTE', 'EN_REVISION', 'COMPLETADA', 'RECHAZADA'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      datos_anonimizados: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      retencion_legal_contable: {
        type: Sequelize.STRING(255),
        allowNull: false,
        defaultValue: 'Retención fiscal y contable obligatoria por 5 años según normativa DGT/CR',
      },
      fecha_solicitud: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      fecha_resolucion: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('solicitudes_eliminacion_datos', ['id_usuario'], {
      name: 'idx_solicitudes_usuario',
    });
    await queryInterface.addIndex('solicitudes_eliminacion_datos', ['estado'], {
      name: 'idx_solicitudes_estado',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('solicitudes_eliminacion_datos');
  },
};
