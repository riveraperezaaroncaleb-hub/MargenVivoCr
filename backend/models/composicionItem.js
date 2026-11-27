'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ComposicionItem extends Model {
    static associate(models) {
      ComposicionItem.belongsTo(models.ItemCatalogo, { foreignKey: 'item_padre_id', as: 'itemPadre' });
      ComposicionItem.belongsTo(models.ItemCatalogo, { foreignKey: 'item_insumo_id', as: 'itemInsumo' });
    }
  }

  ComposicionItem.init(
    {
      id_composicion: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      item_padre_id: { type: DataTypes.INTEGER, allowNull: false },
      item_insumo_id: { type: DataTypes.INTEGER, allowNull: false },
      cantidad_requerida: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
      unidad_medida: { type: DataTypes.STRING(20), allowNull: false },
    },
    {
      sequelize,
      modelName: 'ComposicionItem',
      tableName: 'composicion_items',
      timestamps: false,
      underscored: true,
    }
  );

  return ComposicionItem;
};
