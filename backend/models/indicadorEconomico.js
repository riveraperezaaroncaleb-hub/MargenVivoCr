'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class IndicadorEconomico extends Model {
    static associate(models) {
      IndicadorEconomico.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      IndicadorEconomico.belongsTo(models.Usuario, { foreignKey: 'id_usuario_override', as: 'usuarioOverride' });
      IndicadorEconomico.hasMany(models.OverrideCambiario, { foreignKey: 'id_indicador', as: 'overrides' });
    }
  }

  IndicadorEconomico.init(
    {
      id_indicador: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: true },
      fuente: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'BCCR' },
      fecha_referencia: { type: DataTypes.DATEONLY, allowNull: false },
      tipo_cambio_compra: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
      tipo_cambio_venta: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
      es_override_manual: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      id_usuario_override: { type: DataTypes.INTEGER, allowNull: true },
      justificacion_override: { type: DataTypes.STRING(255), allowNull: true },
      estado_sincronizacion: {
        type: DataTypes.ENUM('SINCRONIZADO', 'MANUAL', 'ERROR'),
        allowNull: false,
        defaultValue: 'SINCRONIZADO',
      },
      consultado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'IndicadorEconomico',
      tableName: 'indicadores_economicos',
      timestamps: false,
      underscored: true,
      indexes: [
        {
          name: 'uq_indicadores_empresa_fecha',
          unique: true,
          fields: ['id_empresa', 'fecha_referencia'],
        },
      ],
    }
  );

  return IndicadorEconomico;
};
