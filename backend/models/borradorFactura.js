'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class BorradorFactura extends Model {
    static associate(models) {
      BorradorFactura.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      BorradorFactura.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  BorradorFactura.init(
    {
      id_borrador: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: true },
      numero_factura: { type: DataTypes.STRING(60), allowNull: true },
      emisor: { type: DataTypes.STRING(180), allowNull: true },
      identificacion_emisor: { type: DataTypes.STRING(30), allowNull: true },
      fecha_emision: { type: DataTypes.DATEONLY, allowNull: true },
      moneda: { type: DataTypes.ENUM('CRC', 'USD'), allowNull: false, defaultValue: 'CRC' },
      subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      impuestos: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      lineas: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
      estado: {
        type: DataTypes.ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      origen_archivo: { type: DataTypes.STRING(255), allowNull: true },
      diagnostico_ia: { type: DataTypes.TEXT, allowNull: true },
      proveedor_modelo: { type: DataTypes.STRING(80), allowNull: true },
      fecha_creacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'BorradorFactura',
      tableName: 'borradores_factura',
      timestamps: false,
      underscored: true,
    }
  );

  return BorradorFactura;
};
