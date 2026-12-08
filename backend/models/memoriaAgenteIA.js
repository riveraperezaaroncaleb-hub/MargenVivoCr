'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MemoriaAgenteIA extends Model {
    static associate(models) {
      MemoriaAgenteIA.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      MemoriaAgenteIA.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  MemoriaAgenteIA.init(
    {
      id_memoria: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: true },
      numero_agente: { type: DataTypes.INTEGER, allowNull: false },
      clave_memoria: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'contexto_conversacion' },
      rol_mensaje: {
        type: DataTypes.ENUM('user', 'assistant', 'system'),
        allowNull: false,
        defaultValue: 'assistant',
      },
      contenido: { type: DataTypes.TEXT('long'), allowNull: false },
      metadatos: { type: DataTypes.JSON, allowNull: true },
      activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      actualizado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'MemoriaAgenteIA',
      tableName: 'memorias_agentes_ia',
      timestamps: false,
      underscored: true,
    }
  );

  return MemoriaAgenteIA;
};
