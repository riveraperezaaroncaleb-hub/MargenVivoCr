'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Tercero extends Model {
    static associate(models) {
      Tercero.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      Tercero.hasMany(models.GastoOperativo, { foreignKey: 'id_proveedor', as: 'gastos' });
      Tercero.hasMany(models.CompraProveedor, { foreignKey: 'id_proveedor', as: 'compras' });
      Tercero.hasMany(models.Venta, { foreignKey: 'id_cliente', as: 'ventas' });
    }
  }

  Tercero.init(
    {
      id_tercero: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      tipo_tercero: { type: DataTypes.ENUM('CLIENTE', 'PROVEEDOR'), allowNull: false },
      identificacion: { type: DataTypes.STRING(30), allowNull: false },
      nombre_legal: { type: DataTypes.STRING(180), allowNull: false },
      actividad_hacienda: { type: DataTypes.STRING(255), allowNull: true },
      estado_tributario: { type: DataTypes.STRING(60), allowNull: true },
      correo: { type: DataTypes.STRING(150), allowNull: true },
      telefono: { type: DataTypes.STRING(30), allowNull: true },
      validado_hacienda: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ultima_consulta_atv: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'Tercero',
      tableName: 'terceros',
      timestamps: false,
      underscored: true,
    }
  );

  return Tercero;
};
