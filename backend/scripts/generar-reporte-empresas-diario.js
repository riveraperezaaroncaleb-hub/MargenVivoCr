'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const sequelize = require('../config/database');
const { generarReporteEmpresasUltimoDia } = require('../services/reporteEmpresasDiariasService');

(async () => {
  try {
    await sequelize.authenticate();
    const resultado = await generarReporteEmpresasUltimoDia({ guardar: true });
    console.log('Reporte generado correctamente.');
    console.log(`Archivo: ${resultado.rutaArchivo}`);
    console.log(`Empresas (ultimo dia): ${resultado.total_empresas}`);
    console.log(`Proveedor IA: ${resultado.proveedor_modelo}`);
    console.log(`Estado IA: ${resultado.estado_ia}`);
    process.exit(0);
  } catch (err) {
    console.error('Error generando reporte:', err.message);
    process.exit(1);
  }
})();
