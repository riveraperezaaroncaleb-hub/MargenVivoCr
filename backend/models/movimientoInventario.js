'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MovimientoInventario extends Model {
    static associate(models) {
      MovimientoInventario.belongsTo(models.ItemCatalogo, { foreignKey: 'id_item', as: 'item' });
      MovimientoInventario.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  MovimientoInventario.init(
    {
      id_movimiento: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_item: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      tipo_movimiento: { type: DataTypes.ENUM('ENTRADA', 'SALIDA', 'AJUSTE'), allowNull: false },
      cantidad: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
      stock_anterior: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
      stock_resultante: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
      costo_unitario_historico: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
      motivo_auditoria: { type: DataTypes.STRING(255), allowNull: false },
      fecha_movimiento: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'MovimientoInventario',
      tableName: 'movimientos_inventario',
      timestamps: false,
      underscored: true,
    }
  );

  return MovimientoInventario;
};
