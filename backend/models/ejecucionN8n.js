'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class EjecucionN8n extends Model {
    static associate(models) {
      EjecucionN8n.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
    }
  }

  EjecucionN8n.init(
    {
      id_ejecucion_n8n: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      workflow_codigo: { type: DataTypes.ENUM('WF-01', 'WF-02', 'WF-03'), allowNull: false },
      nombre_workflow: { type: DataTypes.STRING(120), allowNull: false },
      disparador: { type: DataTypes.STRING(80), allowNull: false },
      estado: { type: DataTypes.ENUM('EXITOSO', 'FALLIDO'), allowNull: false },
      latencia_ms: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      resumen_resultado: { type: DataTypes.TEXT, allowNull: true },
      ejecutada_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'EjecucionN8n',
      tableName: 'ejecuciones_n8n',
      timestamps: false,
      underscored: true,
    }
  );

  return EjecucionN8n;
};
