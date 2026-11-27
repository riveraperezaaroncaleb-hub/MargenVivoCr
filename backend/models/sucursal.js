'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Sucursal extends Model {
    static associate(models) {
      Sucursal.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      Sucursal.hasMany(models.TurnoCaja, { foreignKey: 'id_sucursal', as: 'turnos' });
    }
  }

  Sucursal.init(
    {
      id_sucursal: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      codigo_sucursal: { type: DataTypes.STRING(30), allowNull: false },
      nombre: { type: DataTypes.STRING(120), allowNull: false },
      ubicacion: { type: DataTypes.STRING(255), allowNull: true },
      activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'Sucursal',
      tableName: 'sucursales',
      timestamps: false,
      underscored: true,
    }
  );

  return Sucursal;
};
