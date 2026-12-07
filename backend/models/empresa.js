'use strict';

const { Model } = require('sequelize');
const { campoCifrado, indiceCiego } = require('../utils/fieldCrypto');

module.exports = (sequelize, DataTypes) => {
  class Empresa extends Model {
    static associate(models) {
      Empresa.hasMany(models.IndicadorEconomico, { foreignKey: 'id_empresa', as: 'indicadores' });
      Empresa.hasMany(models.PoliticaMargenCabys, { foreignKey: 'id_empresa', as: 'politicasMargen' });
      Empresa.hasMany(models.Usuario, { foreignKey: 'id_empresa', as: 'usuarios' });
      Empresa.hasMany(models.BitacoraAuditoriaAcceso, { foreignKey: 'id_empresa', as: 'auditorias' });
      Empresa.hasMany(models.Sucursal, { foreignKey: 'id_empresa', as: 'sucursales' });
      Empresa.hasMany(models.TurnoCaja, { foreignKey: 'id_empresa', as: 'turnosCaja' });
      Empresa.hasMany(models.OverrideCambiario, { foreignKey: 'id_empresa', as: 'overridesCambiarios' });
      Empresa.hasMany(models.DocumentoRag, { foreignKey: 'id_empresa', as: 'documentosRag' });
      Empresa.hasMany(models.EjecucionN8n, { foreignKey: 'id_empresa', as: 'ejecucionesN8n' });
    }
  }

  Empresa.init(
    {
      id_empresa: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      cedula_juridica: campoCifrado('cedula_juridica', { type: DataTypes.STRING(512), allowNull: false }),
      cedula_juridica_hash: { type: DataTypes.STRING(64), allowNull: true, unique: true },
      razon_social: campoCifrado('razon_social', { type: DataTypes.STRING(512), allowNull: false }),
      nombre_comercial: campoCifrado('nombre_comercial', { type: DataTypes.STRING(512), allowNull: false }),
      rubro_negocio: campoCifrado('rubro_negocio', { type: DataTypes.STRING(512), allowNull: true }),
      regimen_tributario_dgt: {
        type: DataTypes.ENUM('TRADICIONAL', 'SIMPLIFICADO', 'EXENTO'),
        allowNull: false,
        defaultValue: 'TRADICIONAL',
      },
      moneda_base: { type: DataTypes.ENUM('CRC', 'USD'), allowNull: false, defaultValue: 'CRC' },
      umbral_alerta_margen: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 15.00 },
      dias_cobertura_minima: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
      estado: { type: DataTypes.ENUM('ACTIVA', 'INACTIVA', 'SUSPENDIDA'), allowNull: false, defaultValue: 'ACTIVA' },
      creado_en: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    {
      sequelize,
      modelName: 'Empresa',
      tableName: 'empresas',
      timestamps: false,
      underscored: true,
      defaultScope: { attributes: { exclude: ['cedula_juridica_hash'] } },
      hooks: {
        beforeSave(empresa) {
          if (empresa.cedula_juridica) {
            empresa.cedula_juridica_hash = indiceCiego(empresa.cedula_juridica, 'identificacion');
          }
        },
      },
    }
  );

  return Empresa;
};
