'use strict';

const { Empresa } = require('../models');
const { generarReporteEmpresasUltimoDia } = require('./reporteEmpresasDiariasService');
const { generarReporteContabilidadDiario } = require('./reporteContabilidadDiariaService');
const agenteIaService = require('./agenteIaService');

const INTERVALO_MS = 24 * 60 * 60 * 1000;
let timer = null;

async function ejecutarProcesosAutomaticosEmpresas() {
  const empresas = await Empresa.findAll({
    where: { estado: 'ACTIVA' },
    attributes: ['id_empresa', 'nombre_comercial'],
  });

  const resumen = [];
  for (const empresa of empresas) {
    try {
      const resultado = await agenteIaService.ejecutarProcesosAutomaticos({
        id_empresa: empresa.id_empresa,
        id_usuario: null,
        roles: ['Administrador'],
      });
      resumen.push({
        id_empresa: empresa.id_empresa,
        total_ejecutados: resultado.total_ejecutados,
        exitosos: resultado.exitosos,
      });
    } catch (err) {
      resumen.push({
        id_empresa: empresa.id_empresa,
        error: err.message,
      });
    }
  }
  return resumen;
}

function iniciarSchedulerReporteEmpresas() {
  if (timer) return;
  const habilitado = process.env.REPORTE_EMPRESAS_AUTO === 'true' || process.env.PROCESOS_AUTOMATICOS_IA === 'true';
  if (!habilitado) return;

  const ejecutar = async () => {
    try {
      const r = await generarReporteEmpresasUltimoDia({ guardar: true });
      console.log(`[auto] reporte empresas: ${r.rutaArchivo} (${r.total_empresas} empresas, IA=${r.estado_ia})`);
    } catch (err) {
      console.error('[auto] reporte empresas error:', err.message);
    }

    try {
      const res = await ejecutarProcesosAutomaticosEmpresas();
      const ok = res.filter((x) => !x.error).length;
      console.log(`[auto] procesos IA ejecutados para ${ok}/${res.length} empresas activas`);

      // Reporte contable diario por empresa activa (incluye seccion por rol generada por IA)
      for (const empresa of await Empresa.findAll({ where: { estado: 'ACTIVA' }, attributes: ['id_empresa'] })) {
        try {
          const rc = await generarReporteContabilidadDiario({ id_empresa: empresa.id_empresa, fecha: new Date(), guardar: true });
          console.log(`[auto] reporte contabilidad empresa ${empresa.id_empresa}: ${rc.fecha} IA=${rc.estado_ia}`);
        } catch (e) {
          console.error(`[auto] reporte contabilidad empresa ${empresa.id_empresa} error:`, e.message);
        }
      }
    } catch (err) {
      console.error('[auto] procesos IA error:', err.message);
    }
  };

  // Ejecuta al iniciar y luego cada 24h
  ejecutar();
  timer = setInterval(ejecutar, INTERVALO_MS);
  if (typeof timer.unref === 'function') timer.unref();
}

module.exports = { iniciarSchedulerReporteEmpresas, ejecutarProcesosAutomaticosEmpresas };
