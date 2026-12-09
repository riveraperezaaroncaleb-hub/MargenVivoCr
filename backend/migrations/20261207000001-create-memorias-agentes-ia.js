'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('memorias_agentes_ia', {
      id_memoria: {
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
      clave_memoria: {
        type: Sequelize.STRING(120),
        allowNull: false,
        defaultValue: 'contexto_conversacion',
      },
      rol_mensaje: {
        type: Sequelize.ENUM('user', 'assistant', 'system'),
        allowNull: false,
        defaultValue: 'assistant',
      },
      contenido: {
        type: Sequelize.TEXT('long'),
        allowNull: false,
      },
      metadatos: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      activo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      actualizado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    await queryInterface.addIndex('memorias_agentes_ia', ['id_empresa', 'numero_agente', 'creado_en'], {
      name: 'idx_memoria_ia_empresa_agente',
    });
    await queryInterface.addIndex('memorias_agentes_ia', ['id_empresa', 'id_usuario', 'numero_agente'], {
      name: 'idx_memoria_ia_usuario_agente',
    });

    const docsTable = await queryInterface.describeTable('documentos_rag');
    if (!docsTable.es_publico) {
      await queryInterface.addColumn('documentos_rag', 'es_publico', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('memorias_agentes_ia');
    const docsTable = await queryInterface.describeTable('documentos_rag');
    if (docsTable.es_publico) {
      await queryInterface.removeColumn('documentos_rag', 'es_publico');
    }
  },
};
