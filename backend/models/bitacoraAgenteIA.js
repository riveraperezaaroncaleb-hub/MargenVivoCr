'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class BitacoraAgenteIA extends Model {
    static associate(models) {
      BitacoraAgenteIA.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      BitacoraAgenteIA.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
      BitacoraAgenteIA.hasMany(models.AlertaAnomalia, { foreignKey: 'id_ejecucion_ia', as: 'alertas' });
    }
  }

  BitacoraAgenteIA.init(
    {
      id_ejecucion: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: true },
      numero_agente: { type: DataTypes.INTEGER, allowNull: false },
      nombre_agente: { type: DataTypes.STRING(100), allowNull: false },
      proveedor_modelo: { type: DataTypes.STRING(80), allowNull: false },
      resumen_entrada: { type: DataTypes.TEXT, allowNull: true },
      resumen_salida: { type: DataTypes.TEXT, allowNull: true },
      tokens_consumidos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      estado_ejecucion: {
        type: DataTypes.ENUM('EXITOSA', 'FALLIDA', 'PARCIAL'),
        allowNull: false,
        defaultValue: 'EXITOSA',
      },
      ejecutada_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'BitacoraAgenteIA',
      tableName: 'bitacora_agentes_ia',
      timestamps: false,
      underscored: true,
    }
  );

  return BitacoraAgenteIA;
};
