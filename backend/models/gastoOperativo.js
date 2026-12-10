'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class GastoOperativo extends Model {
    static associate(models) {
      GastoOperativo.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      GastoOperativo.belongsTo(models.CategoriaOperativa, { foreignKey: 'id_categoria', as: 'categoria' });
      GastoOperativo.belongsTo(models.Tercero, { foreignKey: 'id_proveedor', as: 'proveedor' });
      GastoOperativo.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
      GastoOperativo.hasMany(models.AlertaAnomalia, { foreignKey: 'id_gasto', as: 'alertas' });
    }
  }

  GastoOperativo.init(
    {
      id_gasto: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_categoria: { type: DataTypes.INTEGER, allowNull: false },
      id_proveedor: { type: DataTypes.INTEGER, allowNull: true },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      descripcion: { type: DataTypes.STRING(255), allowNull: false },
      monto: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      moneda: { type: DataTypes.ENUM('CRC', 'USD'), allowNull: false, defaultValue: 'CRC' },
      fecha_gasto: { type: DataTypes.DATEONLY, allowNull: false },
      es_recurrente: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      estado_reconciliacion: {
        type: DataTypes.ENUM('PENDIENTE', 'CONCILIADO', 'OBSERVADO'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      url_respaldo_archivo: { type: DataTypes.STRING(255), allowNull: true },
      estado: { type: DataTypes.ENUM('ACTIVO', 'ANULADO'), allowNull: false, defaultValue: 'ACTIVO' },
      anulado_en: { type: DataTypes.DATE, allowNull: true },
      motivo_anulacion: { type: DataTypes.STRING(255), allowNull: true },
    },
    {
      sequelize,
      modelName: 'GastoOperativo',
      tableName: 'gastos_operativos',
      timestamps: false,
      underscored: true,
    }
  );

  return GastoOperativo;
};
