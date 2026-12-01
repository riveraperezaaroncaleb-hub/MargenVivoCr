'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.renameTable('bitacora_agentes_ia', 'logs_agentes_ia');
    await queryInterface.renameTable('bitacora_auditoria_accesos', 'bitacora_auditoria');
  },

  async down(queryInterface) {
    await queryInterface.renameTable('bitacora_auditoria', 'bitacora_auditoria_accesos');
    await queryInterface.renameTable('logs_agentes_ia', 'bitacora_agentes_ia');
  },
};
