'use strict';

const { Model } = require('sequelize');
const { campoCifrado, campoCifradoJson } = require('../utils/fieldCrypto');

module.exports = (sequelize, DataTypes) => {
  class PerfilFacial extends Model {
    static associate(models) {
      PerfilFacial.belongsTo(models.Empresa, { foreignKey: 'id_empresa', as: 'empresa' });
      PerfilFacial.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  PerfilFacial.init(
    {
      id_perfil_facial: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_empresa: { type: DataTypes.INTEGER, allowNull: false },
      id_usuario: { type: DataTypes.INTEGER, allowNull: true },
      nombre: campoCifrado('nombre', { type: DataTypes.STRING(512), allowNull: false }),
      descriptor: campoCifradoJson('descriptor', { type: DataTypes.JSON, allowNull: false }),
      consentimiento_biometrico: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      version_consentimiento: { type: DataTypes.STRING(30), allowNull: true },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      actualizado_en: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'PerfilFacial',
      tableName: 'perfiles_faciales',
      timestamps: false,
      underscored: true,
    }
  );

  return PerfilFacial;
};
