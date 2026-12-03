import axiosClient from './axiosClient';

function unwrapList(resData) {
  return Array.isArray(resData) ? resData : resData?.data || [];
}

function normalizeItem(it) {
  return {
    ...it,
    id: it.id ?? it.id_item,
    precio_venta: Number(it.precio_venta ?? it.precio_venta_actual ?? 0),
    costo_promedio_ponderado: Number(it.costo_promedio_ponderado ?? 0),
    stock_actual: Number(it.stock_actual ?? 0),
    dias_cobertura_estimados: Number(it.dias_cobertura_estimados ?? 0),
  };
}

export function extractApiError(err, fallback = 'Ocurrió un error al procesar la solicitud') {
  return err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;
}

export async function getItems(params = {}) {
  const query = new URLSearchParams();
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.order) query.set('order', params.order);
  if (params.activo !== undefined) query.set('activo', String(params.activo));
  const qs = query.toString() ? `?${query.toString()}` : '';
  const { data } = await axiosClient.get(`/catalogo/items${qs}`);
  return unwrapList(data).map(normalizeItem);
}

export async function createItem(payload) {
  const { data } = await axiosClient.post('/catalogo/items', payload);
  return normalizeItem(data?.data || data);
}

export async function updateItem(id, payload) {
  const { data } = await axiosClient.put(`/catalogo/items/${id}`, payload);
  return normalizeItem(data?.data || data);
}

export async function deleteItem(id) {
  const { data } = await axiosClient.delete(`/catalogo/items/${id}`);
  return data;
}

export async function getMovimientosInventario() {
  const { data } = await axiosClient.get('/catalogo/movimientos');
  return unwrapList(data);
}

export async function crearAjusteInventario(payload) {
  const { data } = await axiosClient.post('/catalogo/ajustes', payload);
  return data;
}

export async function getCategoriasOperativas() {
  const { data } = await axiosClient.get('/catalogo/categorias');
  return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_categoria }));
}

export async function createCategoriaOperativa(payload) {
  const { data } = await axiosClient.post('/catalogo/categorias', payload);
  return { ...data, id: data?.id ?? data?.id_categoria };
}

export async function updateCategoriaOperativa(id, payload) {
  const { data } = await axiosClient.put(`/catalogo/categorias/${id}`, payload);
  return { ...data, id: data?.id ?? data?.id_categoria };
}

export async function deleteCategoriaOperativa(id) {
  const { data } = await axiosClient.delete(`/catalogo/categorias/${id}`);
  return data;
}

export async function getProveedores() {
  const { data } = await axiosClient.get('/terceros?tipo_tercero=PROVEEDOR');
  return unwrapList(data).map((p) => ({ ...p, id: p.id ?? p.id_tercero }));
}

export async function createProveedor(payload) {
  const { data } = await axiosClient.post('/terceros', { ...payload, tipo_tercero: 'PROVEEDOR' });
  return data?.data || data;
}

export async function getClientes() {
  const { data } = await axiosClient.get('/terceros?tipo_tercero=CLIENTE');
  return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_tercero }));
}

export async function createCliente(payload) {
  const { data } = await axiosClient.post('/terceros', { ...payload, tipo_tercero: 'CLIENTE' });
  return data?.data || data;
}

export async function updateTercero(id, payload) {
  const { data } = await axiosClient.put(`/terceros/${id}`, payload);
  return data?.data || data;
}

export async function deleteTercero(id) {
  const { data } = await axiosClient.delete(`/terceros/${id}`);
  return data;
}

export async function getEmpresaConfig() {
  const { data } = await axiosClient.get('/empresas');
  const lista = unwrapList(data);
  return lista[0] || null;
}

export async function getCompras() {
  const { data } = await axiosClient.get('/compras');
  return unwrapList(data);
}

export async function createCompra(payload) {
  const { data } = await axiosClient.post('/compras', payload);
  return data?.data || data;
}

export async function getVentas() {
  const { data } = await axiosClient.get('/ventas');
  return unwrapList(data);
}

export async function createVenta(payload) {
  const { data } = await axiosClient.post('/ventas', payload);
  return data?.data || data;
}

export async function getGastos() {
  const { data } = await axiosClient.get('/gastos');
  return unwrapList(data);
}

export async function createGasto(payload) {
  const { data } = await axiosClient.post('/gastos', {
    ...payload,
    id_categoria: payload.id_categoria_operativa ?? payload.id_categoria,
    fecha_gasto: payload.fecha ?? payload.fecha_gasto,
  });
  return data;
}

export async function getAlertas(estado) {
  const query = estado ? `?estado=${encodeURIComponent(estado)}` : '';
  const { data } = await axiosClient.get(`/alertas${query}`);
  return unwrapList(data).map((a) => ({ ...a, id: a.id ?? a.id_alerta }));
}

export async function resolverAlerta(id, justificacion_cierre) {
  const { data } = await axiosClient.patch(`/alertas/${id}/resolver`, {
    estado: 'RESUELTA',
    justificacion_cierre,
  });
  return data?.data || data;
}
