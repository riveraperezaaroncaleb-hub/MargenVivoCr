'use strict';

const { Empresa } = require('../models');
const agenteIaService = require('./agenteIaService');

const INTERVALO_MINUTOS_DEFECTO = 2;
const AGENTES_AUTONOMOS = Object.freeze([4, 5, 7]);

let timer = null;
let ejecutando = false;

function obtenerIntervaloMs() {
  const minutos = Number(process.env.ANALISTA_AUTONOMO_INTERVALO_MIN);
  const valor = Number.isFinite(minutos) && minutos > 0 ? minutos : INTERVALO_MINUTOS_DEFECTO;
  return valor * 60 * 1000;
}

async function ejecutarAnalistasAutonomosEmpresas() {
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
        agentes: AGENTES_AUTONOMOS,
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

function iniciarSchedulerAnalistaAutonomo() {
  if (timer) return;
  if (process.env.ANALISTA_AUTONOMO_ACTIVO === 'false') {
    console.log('[auto-analista] desactivado por ANALISTA_AUTONOMO_ACTIVO=false');
    return;
  }

  const intervaloMs = obtenerIntervaloMs();

  const ejecutar = async () => {
    if (ejecutando) {
      console.warn('[auto-analista] la actualización anterior sigue en curso; se omite este ciclo');
      return;
    }
    ejecutando = true;
    const inicio = Date.now();
    try {
      const resumen = await ejecutarAnalistasAutonomosEmpresas();
      const ok = resumen.filter((empresa) => !empresa.error).length;
      console.log(
        `[auto-analista] actualización IA (AG-04, AG-05, AG-07) en ${ok}/${resumen.length} empresas activas (${Date.now() - inicio} ms)`
      );
    } catch (err) {
      console.error('[auto-analista] error:', err.message);
    } finally {
      ejecutando = false;
    }
  };

  ejecutar();
  timer = setInterval(ejecutar, intervaloMs);
  if (typeof timer.unref === 'function') timer.unref();
  console.log(`[auto-analista] activo cada ${intervaloMs / 60000} min (AG-04, AG-05, AG-07)`);
}

module.exports = {
  iniciarSchedulerAnalistaAutonomo,
  ejecutarAnalistasAutonomosEmpresas,
  AGENTES_AUTONOMOS,
};
