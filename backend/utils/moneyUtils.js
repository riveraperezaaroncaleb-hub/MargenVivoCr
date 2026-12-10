'use strict';

/**
 * Normaliza montos a la moneda base usando tipo_cambio_aplicado cuando existe.
 * - CRC -> monto
 * - USD -> monto * tipoCambio (tipo_cambio_aplicado / tipo_cambio / tc)
 * Si falta TC para USD, retorna null para marcarlo como no convertible (se reporta aparte).
 */
function montoEnCrc(monto, moneda, tipoCambio) {
  const m = Number(monto);
  if (!Number.isFinite(m)) return 0;
  if ((moneda || 'CRC') === 'CRC') return m;
  const tc = Number(tipoCambio);
  if (Number.isFinite(tc) && tc > 0) return m * tc;
  return null;
}

function sumarEnCrc(rows, campoMonto, campoMoneda = 'moneda', campoTc = 'tipo_cambio_aplicado') {
  let total = 0;
  let pendientesUsd = 0;
  for (const r of rows || []) {
    const moneda = r[campoMoneda] || (typeof r.get === 'function' ? r.get(campoMoneda) : 'CRC');
    const monto = r[campoMonto] ?? (typeof r.get === 'function' ? r.get(campoMonto) : 0);
    const tc = r[campoTc] ?? (typeof r.get === 'function' ? r.get(campoTc) : null);
    const crc = montoEnCrc(monto, moneda, tc);
    if (crc === null) pendientesUsd += Number(monto) || 0;
    else total += crc;
  }
  return { total_crc: total, pendiente_usd_sin_tc: pendientesUsd };
}

module.exports = { montoEnCrc, sumarEnCrc };
