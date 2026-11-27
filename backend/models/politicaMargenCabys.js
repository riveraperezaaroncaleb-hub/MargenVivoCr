'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PoliticaMargenCabys extends Model {
    static associate(models) {
      PoliticaMargenCabys.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
    }
  }

  PoliticaMargenCabys.init(
    {
      id_politica: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      codigo_cabys_familia: { type: DataTypes.STRING(13), allowNull: false },
      nombre_familia: { type: DataTypes.STRING(150), allowNull: false },
      margen_minimo_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      margen_objetivo_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      dias_runway_minimo: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
      activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'PoliticaMargenCabys',
      tableName: 'politicas_margen_cabys',
      timestamps: false,
      underscored: true,
    }
  );

  return PoliticaMargenCabys;
};
