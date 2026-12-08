'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DocumentoRag extends Model {
    static associate(models) {
      DocumentoRag.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
    }
  }

  DocumentoRag.init(
    {
      id_documento: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      titulo: { type: DataTypes.STRING(180), allowNull: false },
      categoria_doc: { type: DataTypes.STRING(80), allowNull: false },
      rol_minimo_acceso: {
        type: DataTypes.ENUM('Administrador', 'Colaborador', 'Auditor', 'Cliente'),
        allowNull: false,
        defaultValue: 'Colaborador',
      },
      contenido_texto: { type: DataTypes.TEXT('long'), allowNull: false },
      fuente_referencia: { type: DataTypes.STRING(255), allowNull: true },
      es_publico: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'DocumentoRag',
      tableName: 'documentos_rag',
      timestamps: false,
      underscored: true,
    }
  );

  return DocumentoRag;
};
