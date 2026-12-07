import axiosClient from './axiosClient';

function numeroValido(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

export async function getBccrHoy() {
  const { data } = await axiosClient.get('/integraciones/bccr/hoy');
  const payload = data?.data || data;
  return {
    fecha: payload.fecha ?? payload.fecha_referencia ?? null,
    compra: numeroValido(payload.compra ?? payload.tipo_cambio_compra),
    venta: numeroValido(payload.venta ?? payload.tipo_cambio_venta),
    fuente: payload.fuente || 'SIN_DATOS',
  };
}

export async function getMercadoGlobal() {
  const { data } = await axiosClient.get('/integraciones/mercado');
  return data?.data || data;
}

export async function consultarHacienda(identificacion) {
  const cleanId = String(identificacion || '').replace(/[\s-]/g, '');
  const { data } = await axiosClient.get(`/integraciones/hacienda/${encodeURIComponent(cleanId)}`);
  return data?.data || data;
}
