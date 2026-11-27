'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TurnoCaja extends Model {
    static associate(models) {
      TurnoCaja.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      TurnoCaja.belongsTo(models.Sucursal, { foreignKey: 'id_sucursal', as: 'sucursal' });
      TurnoCaja.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  TurnoCaja.init(
    {
      id_turno: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_sucursal: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      fecha_apertura: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      fecha_cierre: { type: DataTypes.DATE, allowNull: true },
      monto_apertura_crc: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
      monto_cierre_crc: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
      estado: { type: DataTypes.ENUM('ABIERTA', 'CERRADA'), allowNull: false, defaultValue: 'ABIERTA' },
    },
    {
      sequelize,
      modelName: 'TurnoCaja',
      tableName: 'turnos_caja',
      timestamps: false,
      underscored: true,
    }
  );

  return TurnoCaja;
};
