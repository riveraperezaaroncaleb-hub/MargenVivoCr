'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('solicitudes_registro_cuentas', {
      id_solicitud: {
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
      nombre_completo: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      correo: {
        type: Sequelize.STRING(150),
        allowNull: false,
      },
      identificacion: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      departamento_area: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      rol_solicitado: {
        type: Sequelize.ENUM('Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        defaultValue: 'Cliente',
      },
      password_hash: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      acepto_terminos: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      acepto_privacidad: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      ip_registro: {
        type: Sequelize.STRING(45),
        allowNull: true,
      },
      estado: {
        type: Sequelize.ENUM('PENDIENTE', 'APROBADA', 'RECHAZADA'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      revisado_por: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      motivo_rechazo: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      resuelto_en: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('solicitudes_registro_cuentas', ['id_empresa', 'estado'], {
      name: 'idx_sol_reg_empresa_estado',
    });
    await queryInterface.addIndex('solicitudes_registro_cuentas', ['correo'], {
      name: 'idx_sol_reg_correo',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('solicitudes_registro_cuentas');
  },
};
