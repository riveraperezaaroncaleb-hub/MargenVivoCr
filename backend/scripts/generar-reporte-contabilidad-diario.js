'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const sequelize = require('../config/database');
const { generarReporteContabilidadDiario } = require('../services/reporteContabilidadDiariaService');

const idEmpresa = Number(process.argv[2] || process.env.N8N_ID_EMPRESA || 1);
const fecha = process.argv[3] ? new Date(process.argv[3]) : new Date();

(async () => {
  try {
    await sequelize.authenticate();
    const r = await generarReporteContabilidadDiario({ id_empresa: idEmpresa, fecha, guardar: true });
    console.log('Reporte contable diario generado.');
    console.log(`Archivo: ${r.rutaArchivo}`);
    console.log(`Fecha: ${r.fecha}`);
    console.log(`IA: ${r.estado_ia} (${r.proveedor_modelo})`);
    console.log(`Ventas: ${r.resumen.cantidad_ventas} / Compras: ${r.resumen.cantidad_compras} / Gastos: ${r.resumen.cantidad_gastos}`);
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
})();
