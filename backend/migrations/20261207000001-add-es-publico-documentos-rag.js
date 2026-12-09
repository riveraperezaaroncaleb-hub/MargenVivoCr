'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('documentos_rag', 'es_publico', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await queryInterface.addIndex('documentos_rag', ['es_publico'], {
      name: 'idx_documentos_rag_es_publico',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('documentos_rag', 'idx_documentos_rag_es_publico');
    await queryInterface.removeColumn('documentos_rag', 'es_publico');
  },
};
