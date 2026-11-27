import axiosClient from './axiosClient';

export async function getBccrHoy() {
  const { data } = await axiosClient.get('/integraciones/bccr/hoy');
  const payload = data?.data || data;
  return {
    fecha: payload.fecha ?? payload.fecha_referencia,
    compra: Number(payload.compra ?? payload.tipo_cambio_compra ?? 510),
    venta: Number(payload.venta ?? payload.tipo_cambio_venta ?? 518),
    fuente: payload.fuente || 'FALLBACK',
  };
}

export async function consultarHacienda(identificacion) {
  const cleanId = String(identificacion || '').replace(/[\s-]/g, '');
  const { data } = await axiosClient.get(`/integraciones/hacienda/${encodeURIComponent(cleanId)}`);
  return data?.data || data;
}
