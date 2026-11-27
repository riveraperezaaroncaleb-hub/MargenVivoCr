'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bitacora_auditoria_accesos', {
      id_evento_acceso: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_empresa: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'empresas', key: 'id_empresa' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      id_usuario: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tipo_evento: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      ip_origen: {
        type: Sequelize.STRING(45),
        allowNull: true,
      },
      detalle_cambio: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      ocurrido_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('bitacora_auditoria_accesos', ['id_empresa'], { name: 'idx_bitacora_empresa' });
    await queryInterface.addIndex('bitacora_auditoria_accesos', ['id_usuario'], { name: 'idx_bitacora_usuario' });
    await queryInterface.addIndex('bitacora_auditoria_accesos', ['tipo_evento', 'ocurrido_en'], {
      name: 'idx_bitacora_evento_fecha',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('bitacora_auditoria_accesos');
  },
};
