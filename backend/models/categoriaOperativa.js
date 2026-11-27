'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CategoriaOperativa extends Model {
    static associate(models) {
      CategoriaOperativa.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      CategoriaOperativa.hasMany(models.ItemCatalogo, { foreignKey: 'id_categoria', as: 'items' });
      CategoriaOperativa.hasMany(models.GastoOperativo, { foreignKey: 'id_categoria', as: 'gastos' });
    }
  }

  CategoriaOperativa.init(
    {
      id_categoria: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      nombre: { type: DataTypes.STRING(120), allowNull: false },
      tipo: { type: DataTypes.ENUM('INGRESO', 'GASTO', 'INV'), allowNull: false },
      presupuesto_mensual: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
      umbral_desviacion_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 15.00 },
    },
    {
      sequelize,
      modelName: 'CategoriaOperativa',
      tableName: 'categorias_operativas',
      timestamps: false,
      underscored: true,
    }
  );

  return CategoriaOperativa;
};
