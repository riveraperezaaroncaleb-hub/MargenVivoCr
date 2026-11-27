'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SolicitudEliminacionDatos extends Model {
    static associate(models) {
      SolicitudEliminacionDatos.belongsTo(models.Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
    }
  }

  SolicitudEliminacionDatos.init(
    {
      id_solicitud: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      id_usuario: { type: DataTypes.INTEGER, allowNull: false },
      motivo: { type: DataTypes.TEXT, allowNull: false },
      estado: {
        type: DataTypes.ENUM('PENDIENTE', 'EN_REVISION', 'COMPLETADA', 'RECHAZADA'),
        allowNull: false,
        defaultValue: 'PENDIENTE',
      },
      datos_anonimizados: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      retencion_legal_contable: {
        type: DataTypes.STRING(255),
        allowNull: false,
        defaultValue: 'Retención fiscal y contable obligatoria por 5 años según normativa DGT/CR',
      },
      fecha_solicitud: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      fecha_resolucion: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'SolicitudEliminacionDatos',
      tableName: 'solicitudes_eliminacion_datos',
      timestamps: false,
      underscored: true,
    }
  );

  return SolicitudEliminacionDatos;
};
