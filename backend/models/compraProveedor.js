'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CompraProveedor extends Model {
    static associate(models) {
      CompraProveedor.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      CompraProveedor.belongsTo(models.Tercero, { foreignKey: 'id_proveedor', as: 'proveedor' });
      CompraProveedor.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
      CompraProveedor.hasMany(models.DetalleCompra, { foreignKey: 'id_compra', as: 'detalles' });
    }
  }

  CompraProveedor.init(
    {
      id_compra: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_proveedor: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      numero_factura: { type: DataTypes.STRING(60), allowNull: false },
      clave_numerica_hacienda: { type: DataTypes.STRING(50), allowNull: true },
      fecha_emision: { type: DataTypes.DATEONLY, allowNull: false },
      moneda: { type: DataTypes.ENUM('CRC', 'USD'), allowNull: false, defaultValue: 'CRC' },
      tipo_cambio_aplicado: { type: DataTypes.DECIMAL(10, 4), allowNull: false, defaultValue: 1.0000 },
      subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      impuestos: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
      total_compra: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      origen_registro: { type: DataTypes.ENUM('XML', 'IA', 'MANUAL'), allowNull: false, defaultValue: 'MANUAL' },
      url_respaldo_archivo: { type: DataTypes.STRING(255), allowNull: true },
      estado: { type: DataTypes.ENUM('ACTIVA', 'ANULADA'), allowNull: false, defaultValue: 'ACTIVA' },
      anulada_en: { type: DataTypes.DATE, allowNull: true },
      motivo_anulacion: { type: DataTypes.STRING(255), allowNull: true },
    },
    {
      sequelize,
      modelName: 'CompraProveedor',
      tableName: 'compras_proveedores',
      timestamps: false,
      underscored: true,
    }
  );

  return CompraProveedor;
};
