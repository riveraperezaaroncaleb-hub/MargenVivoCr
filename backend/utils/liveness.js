'use strict';

const LIMITES_LIVENESS = Object.freeze({
  minFrames: 5,
  maxFrames: 30,
  minDurationMs: 400,
  maxDurationMs: 30000,
  minVariance: 0.008,
  maxVariance: 0.45,
  minMovementScore: 0.015,
  maxMovementScore: 10,
});

function estaEnRango(valor, minimo, maximo) {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= minimo && numero <= maximo;
}

function esEnteroEnRango(valor, minimo, maximo) {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= minimo && numero <= maximo;
}

function tieneMicroMovimiento(liveness) {
  return (
    liveness.parpadeoDetectado === true ||
    liveness.movimientoCabeza === true ||
    liveness.variacionProfundidad === true
  );
}

function esPruebaVidaValida(liveness) {
  if (!liveness || typeof liveness !== 'object') return false;

  return (
    tieneMicroMovimiento(liveness) &&
    esEnteroEnRango(liveness.framesAnalizados, LIMITES_LIVENESS.minFrames, LIMITES_LIVENESS.maxFrames) &&
    esEnteroEnRango(liveness.duracionMs, LIMITES_LIVENESS.minDurationMs, LIMITES_LIVENESS.maxDurationMs) &&
    estaEnRango(liveness.varianzaDescriptor, LIMITES_LIVENESS.minVariance, LIMITES_LIVENESS.maxVariance) &&
    estaEnRango(liveness.scoreMovimiento, LIMITES_LIVENESS.minMovementScore, LIMITES_LIVENESS.maxMovementScore)
  );
}

module.exports = {
  LIMITES_LIVENESS,
  esPruebaVidaValida,
};
