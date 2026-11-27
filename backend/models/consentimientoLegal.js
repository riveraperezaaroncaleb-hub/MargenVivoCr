'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ConsentimientoLegal extends Model {
    static associate(models) {
      ConsentimientoLegal.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  ConsentimientoLegal.init(
    {
      id_consentimiento: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      version_terminos: { type: DataTypes.STRING(30), allowNull: false },
      version_privacidad: { type: DataTypes.STRING(30), allowNull: false },
      acepto_terminos: { type: DataTypes.BOOLEAN, allowNull: false },
      acepto_privacidad: { type: DataTypes.BOOLEAN, allowNull: false },
      hash_probatorio_sha256: { type: DataTypes.STRING(64), allowNull: false },
      ip_registro: { type: DataTypes.STRING(45), allowNull: true },
      fecha_aceptacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'ConsentimientoLegal',
      tableName: 'consentimientos_legales',
      timestamps: false,
      underscored: true,
    }
  );

  return ConsentimientoLegal;
};
