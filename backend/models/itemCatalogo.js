'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ItemCatalogo extends Model {
    static associate(models) {
      ItemCatalogo.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      ItemCatalogo.belongsTo(models.CategoriaOperativa, { foreignKey: 'id_categoria', as: 'categoria' });
      ItemCatalogo.hasMany(models.MovimientoInventario, { foreignKey: 'id_item', as: 'movimientos' });
      ItemCatalogo.hasMany(models.DetalleCompra, { foreignKey: 'id_item', as: 'detallesCompra' });
      ItemCatalogo.hasMany(models.DetalleVenta, { foreignKey: 'id_item', as: 'detallesVenta' });
      ItemCatalogo.hasMany(models.AlertaAnomalia, { foreignKey: 'id_item', as: 'alertas' });
      ItemCatalogo.hasMany(models.ComposicionItem, { foreignKey: 'item_padre_id', as: 'insumosReceta' });
      ItemCatalogo.hasMany(models.ComposicionItem, { foreignKey: 'item_insumo_id', as: 'usadoEnProductos' });
    }
  }

  ItemCatalogo.init(
    {
      id_item: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_categoria: { type: DataTypes.INTEGER, allowNull: false },
      sku: { type: DataTypes.STRING(60), allowNull: false, unique: true },
      codigo_cabys: { type: DataTypes.STRING(13), allowNull: false },
      nombre: { type: DataTypes.STRING(150), allowNull: false },
      tipo_item: {
        type: DataTypes.ENUM('PRODUCTO', 'INSUMO', 'SERVICIO'),
        allowNull: false,
        defaultValue: 'PRODUCTO',
      },
      unidad_medida: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'Unid' },
      precio_venta_actual: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
      costo_promedio_ponderado: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
      stock_actual: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
      stock_minimo: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
      dias_cobertura_estimados: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'ItemCatalogo',
      tableName: 'items_catalogo',
      timestamps: false,
      underscored: true,
    }
  );

  return ItemCatalogo;
};
