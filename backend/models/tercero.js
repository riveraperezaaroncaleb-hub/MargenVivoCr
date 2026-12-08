'use strict';

const { Model } = require('sequelize');
const { campoCifrado, indiceCiego } = require('../utils/fieldCrypto');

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
      identificacion: campoCifrado('identificacion', { type: DataTypes.STRING(512), allowNull: false }),
      identificacion_hash: { type: DataTypes.STRING(64), allowNull: true },
      nombre_legal: campoCifrado('nombre_legal', { type: DataTypes.STRING(512), allowNull: false }),
      actividad_hacienda: campoCifrado('actividad_hacienda', {
        type: DataTypes.STRING(512),
        allowNull: true,
      }),
      estado_tributario: campoCifrado('estado_tributario', { type: DataTypes.STRING(512), allowNull: true }),
      correo: campoCifrado('correo', { type: DataTypes.STRING(512), allowNull: true }),
      telefono: campoCifrado('telefono', { type: DataTypes.STRING(512), allowNull: true }),
      validado_hacienda: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ultima_consulta_atv: { type: DataTypes.DATE, allowNull: true },
      estado: { type: DataTypes.ENUM('ACTIVO', 'INACTIVO'), allowNull: false, defaultValue: 'ACTIVO' },
    },
    {
      sequelize,
      modelName: 'Tercero',
      tableName: 'terceros',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['identificacion_hash'] } },
      hooks: {
        beforeSave(tercero) {
          if (tercero.identificacion) {
            tercero.identificacion_hash = indiceCiego(tercero.identificacion, 'identificacion');
          }
        },
      },
    }
  );

  return Tercero;
};
