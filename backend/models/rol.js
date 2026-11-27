'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Rol extends Model {
    static associate(models) {
      Rol.belongsToMany(models.Usuario, {
        through: models.UsuarioRol,
        foreignKey: 'id_rol',
        otherKey: 'id_usuario',
        as: 'usuarios',
      });
    }
  }

  Rol.init(
    {
      id_rol: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      nombre_rol: {
        type: DataTypes.ENUM('Administrador', 'Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        unique: true,
      },
      descripcion: { type: DataTypes.STRING(255), allowNull: true },
      nivel_acceso: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      matriz_permisos_json: { type: DataTypes.JSON, allowNull: false },
      es_rol_operativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'Rol',
      tableName: 'roles',
      timestamps: false,
      underscored: true,
    }
  );

  return Rol;
};
