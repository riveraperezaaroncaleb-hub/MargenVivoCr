'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bitacora_agentes_ia', {
      id_ejecucion: {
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
      numero_agente: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      nombre_agente: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      proveedor_modelo: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      resumen_entrada: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      resumen_salida: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      tokens_consumidos: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      estado_ejecucion: {
        type: Sequelize.ENUM('EXITOSA', 'FALLIDA', 'PARCIAL'),
        allowNull: false,
        defaultValue: 'EXITOSA',
      },
      ejecutada_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('bitacora_agentes_ia', ['id_empresa', 'ejecutada_en'], {
      name: 'idx_ia_empresa_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('bitacora_agentes_ia');
  },
};
