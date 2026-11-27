'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('terceros', {
      id_tercero: {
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
      tipo_tercero: {
        type: Sequelize.ENUM('CLIENTE', 'PROVEEDOR'),
        allowNull: false,
      },
      identificacion: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      nombre_legal: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      actividad_hacienda: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      estado_tributario: {
        type: Sequelize.STRING(60),
        allowNull: true,
      },
      correo: {
        type: Sequelize.STRING(150),
        allowNull: true,
      },
      telefono: {
        type: Sequelize.STRING(30),
        allowNull: true,
      },
      validado_hacienda: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      ultima_consulta_atv: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('terceros', ['id_empresa', 'tipo_tercero', 'identificacion'], {
      unique: true,
      name: 'uq_terceros_empresa_tipo_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('terceros');
  },
};
