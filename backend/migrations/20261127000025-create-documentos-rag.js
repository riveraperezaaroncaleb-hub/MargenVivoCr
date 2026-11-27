'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('documentos_rag', {
      id_documento: {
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
      titulo: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      categoria_doc: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      rol_minimo_acceso: {
        type: Sequelize.ENUM('Administrador', 'Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        defaultValue: 'Colaborador',
      },
      contenido_texto: {
        type: Sequelize.TEXT('long'),
        allowNull: false,
      },
      fuente_referencia: {
        type: Sequelize.STRING(255),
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
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('documentos_rag', ['id_empresa', 'categoria_doc'], {
      name: 'idx_doc_rag_empresa_cat',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('documentos_rag');
  },
};
