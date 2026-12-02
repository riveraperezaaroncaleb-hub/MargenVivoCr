'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SolicitudRegistroCuenta extends Model {
    static associate(models) {
      SolicitudRegistroCuenta.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      SolicitudRegistroCuenta.belongsTo(models.Usuario, { foreignKey: 'revisado_por', as: 'revisor' });
    }
  }

  SolicitudRegistroCuenta.init(
    {
      id_solicitud: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      nombre_completo: { type: DataTypes.STRING(150), allowNull: false },
      correo: { type: DataTypes.STRING(150), allowNull: false, validate: { isEmail: true } },
      identificacion: { type: DataTypes.STRING(30), allowNull: false },
      departamento_area: { type: DataTypes.STRING(100), allowNull: true },
      rol_solicitado: {
        type: DataTypes.ENUM('Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        defaultValue: 'Cliente',
      },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      acepto_terminos: { type: DataTypes.BOOLEAN, allowNull: false },
      acepto_privacidad: { type: DataTypes.BOOLEAN, allowNull: false },
      ip_registro: { type: DataTypes.STRING(45), allowNull: true },
      estado: {
        type: DataTypes.ENUM('PENDIENTE', 'APROBADA', 'RECHAZADA'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      revisado_por: { type: DataTypes.INTEGER, allowNull: true },
      motivo_rechazo: { type: DataTypes.STRING(255), allowNull: true },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      resuelto_en: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'SolicitudRegistroCuenta',
      tableName: 'solicitudes_registro_cuentas',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['password_hash'] } },
      scopes: { withPassword: { attributes: {} } },
    }
  );

  return SolicitudRegistroCuenta;
};
