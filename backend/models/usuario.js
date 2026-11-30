'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Usuario extends Model {
    static associate(models) {
      Usuario.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      Usuario.belongsToMany(models.Rol, {
        through: models.UsuarioRol,
        foreignKey: 'id_usuario',
        otherKey: 'id_rol',
        as: 'roles',
      });
      Usuario.hasMany(models.ConsentimientoLegal, { foreignKey: 'id_usuario', as: 'consentimientos' });
      Usuario.hasMany(models.PasswordResetToken, { foreignKey: 'id_usuario', as: 'passwordResetTokens' });
      Usuario.hasMany(models.SolicitudEliminacionDatos, { foreignKey: 'id_usuario', as: 'solicitudesEliminacion' });
      Usuario.hasMany(models.BitacoraAuditoriaAcceso, { foreignKey: 'id_usuario', as: 'accesosAuditados' });
      Usuario.hasMany(models.IndicadorEconomico, { foreignKey: 'id_usuario_override', as: 'indicadoresManuales' });
      Usuario.hasMany(models.TurnoCaja, { foreignKey: 'id_usuario', as: 'turnosCaja' });
      Usuario.hasMany(models.OverrideCambiario, { foreignKey: 'id_usuario', as: 'overridesCambiarios' });
    }
  }

  Usuario.init(
    {
      id_usuario: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      nombre_completo: { type: DataTypes.STRING(150), allowNull: false },
      correo: { type: DataTypes.STRING(150), allowNull: false, unique: true, validate: { isEmail: true } },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      identificacion: { type: DataTypes.STRING(30), allowNull: false },
      estado: {
        type: DataTypes.ENUM('ACTIVO', 'INACTIVO', 'BLOQUEADO', 'ANONIMIZADO'),
        allowNull: false,
        defaultValue: 'ACTIVO',
      },
      ultimo_acceso: { type: DataTypes.DATE, allowNull: true },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      departamento_area: { type: DataTypes.STRING(100), allowNull: true },
    },
    {
      sequelize,
      modelName: 'Usuario',
      tableName: 'usuarios',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['password_hash'] } },
      scopes: { withPassword: { attributes: {} } },
    }
  );

  return Usuario;
};
