import axiosClient from './axiosClient';

export async function getCatalogoCliente() {
  const { data } = await axiosClient.get('/portal-cliente/catalogo');
  return {
    tipo_cambio: data?.tipo_cambio || null,
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

export async function getMisComprasCliente() {
  const { data } = await axiosClient.get('/portal-cliente/mis-compras');
  return Array.isArray(data) ? data : [];
}

export async function consultarRagCliente(consulta) {
  const { data } = await axiosClient.get('/portal-cliente/rag', {
    params: { consulta },
  });
  return data;
}
