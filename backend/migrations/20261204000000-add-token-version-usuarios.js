'use strict';

/**
 * Revocación real de sesiones: cada usuario tiene una versión de sesión (`token_version`).
 * El JWT lleva la versión vigente al momento de emitirse; logout la incrementa y
 * authenticateJWT rechaza cualquier token cuya versión ya no coincida.
 *
 * Tokens emitidos antes de esta migración no traen el claim `tv`; se interpretan como versión 0.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('usuarios', 'token_version', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('usuarios', 'token_version');
  },
};
