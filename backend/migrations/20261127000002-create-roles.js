'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('roles', {
      id_rol: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      nombre_rol: {
        type: Sequelize.ENUM('Administrador', 'Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        unique: true,
      },
      descripcion: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      nivel_acceso: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      matriz_permisos_json: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      es_rol_operativo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('roles');
  },
};
