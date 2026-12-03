'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const stringCifrado = { type: Sequelize.STRING(512), allowNull: true };
    const stringCifradoObligatorio = { type: Sequelize.STRING(512), allowNull: false };

    await queryInterface.addColumn('usuarios', 'correo_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    await queryInterface.addIndex('usuarios', ['correo_hash'], {
      unique: true,
      name: 'uq_usuarios_correo_hash',
    });

    await queryInterface.addColumn('empresas', 'cedula_juridica_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    await queryInterface.addIndex('empresas', ['cedula_juridica_hash'], {
      unique: true,
      name: 'uq_empresas_cedula_hash',
    });

    await queryInterface.addColumn('terceros', 'identificacion_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    await queryInterface.addIndex('terceros', ['id_empresa', 'tipo_tercero', 'identificacion_hash'], {
      unique: true,
      name: 'uq_terceros_empresa_tipo_ident_hash',
    });

    await queryInterface.addColumn('solicitudes_registro_cuentas', 'correo_hash', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    await queryInterface.addIndex('solicitudes_registro_cuentas', ['correo_hash'], {
      name: 'idx_sol_reg_correo_hash',
    });

    await queryInterface.changeColumn('usuarios', 'nombre_completo', stringCifradoObligatorio);
    await queryInterface.changeColumn('usuarios', 'correo', stringCifradoObligatorio);
    await queryInterface.changeColumn('usuarios', 'identificacion', stringCifradoObligatorio);
    await queryInterface.changeColumn('usuarios', 'departamento_area', stringCifrado);

    await queryInterface.changeColumn('empresas', 'cedula_juridica', stringCifradoObligatorio);
    await queryInterface.changeColumn('empresas', 'razon_social', stringCifradoObligatorio);
    await queryInterface.changeColumn('empresas', 'nombre_comercial', stringCifradoObligatorio);
    await queryInterface.changeColumn('empresas', 'rubro_negocio', stringCifrado);

    await queryInterface.changeColumn('terceros', 'identificacion', stringCifradoObligatorio);
    await queryInterface.changeColumn('terceros', 'nombre_legal', stringCifradoObligatorio);
    await queryInterface.changeColumn('terceros', 'actividad_hacienda', stringCifrado);
    await queryInterface.changeColumn('terceros', 'estado_tributario', stringCifrado);
    await queryInterface.changeColumn('terceros', 'correo', stringCifrado);
    await queryInterface.changeColumn('terceros', 'telefono', stringCifrado);

    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'nombre_completo', stringCifradoObligatorio);
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'correo', stringCifradoObligatorio);
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'identificacion', stringCifradoObligatorio);
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'departamento_area', stringCifrado);
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'motivo_rechazo', stringCifrado);

    await queryInterface.changeColumn('perfiles_faciales', 'nombre', stringCifradoObligatorio);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('perfiles_faciales', 'nombre', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });

    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'motivo_rechazo', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'departamento_area', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'identificacion', {
      type: Sequelize.STRING(30),
      allowNull: false,
    });
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'correo', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.changeColumn('solicitudes_registro_cuentas', 'nombre_completo', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.removeIndex('solicitudes_registro_cuentas', 'idx_sol_reg_correo_hash');
    await queryInterface.removeColumn('solicitudes_registro_cuentas', 'correo_hash');

    await queryInterface.changeColumn('terceros', 'telefono', { type: Sequelize.STRING(30), allowNull: true });
    await queryInterface.changeColumn('terceros', 'correo', { type: Sequelize.STRING(150), allowNull: true });
    await queryInterface.changeColumn('terceros', 'estado_tributario', {
      type: Sequelize.STRING(60),
      allowNull: true,
    });
    await queryInterface.changeColumn('terceros', 'actividad_hacienda', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.changeColumn('terceros', 'nombre_legal', {
      type: Sequelize.STRING(180),
      allowNull: false,
    });
    await queryInterface.changeColumn('terceros', 'identificacion', {
      type: Sequelize.STRING(30),
      allowNull: false,
    });
    await queryInterface.removeIndex('terceros', 'uq_terceros_empresa_tipo_ident_hash');
    await queryInterface.removeColumn('terceros', 'identificacion_hash');

    await queryInterface.changeColumn('empresas', 'rubro_negocio', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.changeColumn('empresas', 'nombre_comercial', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.changeColumn('empresas', 'razon_social', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.changeColumn('empresas', 'cedula_juridica', {
      type: Sequelize.STRING(30),
      allowNull: false,
    });
    await queryInterface.removeIndex('empresas', 'uq_empresas_cedula_hash');
    await queryInterface.removeColumn('empresas', 'cedula_juridica_hash');

    await queryInterface.changeColumn('usuarios', 'departamento_area', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
    await queryInterface.changeColumn('usuarios', 'identificacion', {
      type: Sequelize.STRING(30),
      allowNull: false,
    });
    await queryInterface.changeColumn('usuarios', 'correo', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.changeColumn('usuarios', 'nombre_completo', {
      type: Sequelize.STRING(150),
      allowNull: false,
    });
    await queryInterface.removeIndex('usuarios', 'uq_usuarios_correo_hash');
    await queryInterface.removeColumn('usuarios', 'correo_hash');
  },
};
