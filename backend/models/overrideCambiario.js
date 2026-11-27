'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class OverrideCambiario extends Model {
    static associate(models) {
      OverrideCambiario.belongsTo(models.IndicadorEconomico, { foreignKey: 'id_indicador', as: 'indicador' });
      OverrideCambiario.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      OverrideCambiario.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  OverrideCambiario.init(
    {
      id_override: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_indicador: { type: DataTypes.INTEGER, allowNull: false },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      tc_oficial_venta: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
      tc_override_venta: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
      diferencial_crc: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
      motivo: { type: DataTypes.STRING(255), allowNull: false },
      url_respaldo: { type: DataTypes.STRING(255), allowNull: true },
      hash_sha256: { type: DataTypes.STRING(64), allowNull: false },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'OverrideCambiario',
      tableName: 'overrides_cambiarios',
      timestamps: false,
      underscored: true,
    }
  );

  return OverrideCambiario;
};
