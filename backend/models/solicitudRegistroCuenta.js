'use strict';

const { Model } = require('sequelize');
const { campoCifrado, indiceCiego } = require('../utils/fieldCrypto');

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
      nombre_completo: campoCifrado('nombre_completo', { type: DataTypes.STRING(512), allowNull: false }),
      correo: campoCifrado('correo', { type: DataTypes.STRING(512), allowNull: false }),
      correo_hash: { type: DataTypes.STRING(64), allowNull: true },
      identificacion: campoCifrado('identificacion', { type: DataTypes.STRING(512), allowNull: false }),
      departamento_area: campoCifrado('departamento_area', { type: DataTypes.STRING(512), allowNull: true }),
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
      motivo_rechazo: campoCifrado('motivo_rechazo', { type: DataTypes.STRING(512), allowNull: true }),
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      resuelto_en: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'SolicitudRegistroCuenta',
      tableName: 'solicitudes_registro_cuentas',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['password_hash', 'correo_hash'] } },
      scopes: { withPassword: { attributes: {} } },
      hooks: {
        beforeSave(solicitud) {
          if (solicitud.correo) solicitud.correo_hash = indiceCiego(solicitud.correo, 'email');
        },
      },
    }
  );

  return SolicitudRegistroCuenta;
};
