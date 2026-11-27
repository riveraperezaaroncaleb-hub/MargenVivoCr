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

export async function getItems() {
  try {
    const { data } = await axiosClient.get('/items');
    return unwrapList(data).map(normalizeItem);
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.get('/catalogo/items');
      return unwrapList(data).map(normalizeItem);
    }
    throw err;
  }
}

export async function getCategoriasOperativas() {
  try {
    const { data } = await axiosClient.get('/categorias-operativas');
    return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_categoria }));
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.get('/catalogo/categorias');
      return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_categoria }));
    }
    throw err;
  }
}

export async function getProveedores() {
  try {
    const { data } = await axiosClient.get('/proveedores');
    return unwrapList(data).map((p) => ({ ...p, id: p.id ?? p.id_tercero }));
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.get('/terceros?tipo_tercero=PROVEEDOR');
      return unwrapList(data).map((p) => ({ ...p, id: p.id ?? p.id_tercero }));
    }
    throw err;
  }
}

export async function createProveedor(payload) {
  try {
    const { data } = await axiosClient.post('/proveedores', payload);
    return data?.data || data;
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.post('/terceros', { ...payload, tipo_tercero: 'PROVEEDOR' });
      return data?.data || data;
    }
    throw err;
  }
}

export async function getClientes() {
  try {
    const { data } = await axiosClient.get('/clientes');
    return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_tercero }));
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.get('/terceros?tipo_tercero=CLIENTE');
      return unwrapList(data).map((c) => ({ ...c, id: c.id ?? c.id_tercero }));
    }
    throw err;
  }
}

export async function createCliente(payload) {
  try {
    const { data } = await axiosClient.post('/clientes', payload);
    return data?.data || data;
  } catch (err) {
    if (err.response?.status === 404) {
      const { data } = await axiosClient.post('/terceros', { ...payload, tipo_tercero: 'CLIENTE' });
      return data?.data || data;
    }
    throw err;
  }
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
