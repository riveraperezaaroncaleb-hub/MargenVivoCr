'use strict';

const { Model } = require('sequelize');
const { campoCifrado, indiceCiego } = require('../utils/fieldCrypto');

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
      Usuario.hasMany(models.PerfilFacial, { foreignKey: 'id_usuario', as: 'perfilesFaciales' });
    }
  }

  Usuario.init(
    {
      id_usuario: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      nombre_completo: campoCifrado('nombre_completo', { type: DataTypes.STRING(512), allowNull: false }),
      correo: campoCifrado('correo', { type: DataTypes.STRING(512), allowNull: false }),
      correo_hash: { type: DataTypes.STRING(64), allowNull: true, unique: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      identificacion: campoCifrado('identificacion', { type: DataTypes.STRING(512), allowNull: false }),
      estado: {
        type: DataTypes.ENUM('ACTIVO', 'INACTIVO', 'BLOQUEADO', 'ANONIMIZADO'),
        allowNull: false,
        defaultValue: 'ACTIVO',
      },
      ultimo_acceso: { type: DataTypes.DATE, allowNull: true },
      // Versión de sesión: al cerrar sesión se incrementa y revoca los JWT emitidos antes.
      token_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      departamento_area: campoCifrado('departamento_area', { type: DataTypes.STRING(512), allowNull: true }),
    },
    {
      sequelize,
      modelName: 'Usuario',
      tableName: 'usuarios',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['password_hash', 'correo_hash'] } },
      scopes: { withPassword: { attributes: {} } },
      hooks: {
        beforeSave(usuario) {
          if (usuario.correo) usuario.correo_hash = indiceCiego(usuario.correo, 'email');
        },
      },
    }
  );

  return Usuario;
};
