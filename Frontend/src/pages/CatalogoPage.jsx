import { useEffect, useState } from 'react';
import api from '../services/api';

export default function CatalogoPage() {
  const [items, setItems] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [form, setForm] = useState({
    id_categoria: '',
    sku: '',
    codigo_cabys: '',
    nombre: '',
    tipo_item: 'PRODUCTO',
    precio_venta_actual: '',
    costo_promedio_ponderado: '',
    stock_actual: '',
  });
  const [msg, setMsg] = useState('');

  const cargar = () => {
    api.get('/catalogo/items').then((r) => setItems(r.data || [])).catch(() => {});
    api.get('/catalogo/categorias').then((r) => setCategorias(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/catalogo/items', {
        ...form,
        id_categoria: Number(form.id_categoria),
        precio_venta_actual: Number(form.precio_venta_actual || 0),
        costo_promedio_ponderado: Number(form.costo_promedio_ponderado || 0),
        stock_actual: Number(form.stock_actual || 0),
      });
      setForm({
        id_categoria: '',
        sku: '',
        codigo_cabys: '',
        nombre: '',
        tipo_item: 'PRODUCTO',
        precio_venta_actual: '',
        costo_promedio_ponderado: '',
        stock_actual: '',
      });
      setMsg('Ítem registrado en catálogo.');
      cargar();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Error al guardar ítem');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <h1 style={{ fontSize: 24 }}>Catálogo e Inventario CPP</h1>

      <form onSubmit={handleCreate} className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <select className="select" required value={form.id_categoria} onChange={(e) => setForm({ ...form, id_categoria: e.target.value })}>
          <option value="">Categoría...</option>
          {categorias.map((c) => (
            <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
          ))}
        </select>
        <input className="input" placeholder="SKU" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
        <input className="input" placeholder="Código CABYS" required value={form.codigo_cabys} onChange={(e) => setForm({ ...form, codigo_cabys: e.target.value })} />
        <input className="input" placeholder="Nombre del ítem" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
        <input className="input" type="number" step="0.01" placeholder="Precio Venta ₡" value={form.precio_venta_actual} onChange={(e) => setForm({ ...form, precio_venta_actual: e.target.value })} />
        <input className="input" type="number" step="0.01" placeholder="CPP Inicial ₡" value={form.costo_promedio_ponderado} onChange={(e) => setForm({ ...form, costo_promedio_ponderado: e.target.value })} />
        <input className="input" type="number" step="0.01" placeholder="Stock Inicial" value={form.stock_actual} onChange={(e) => setForm({ ...form, stock_actual: e.target.value })} />
        <button type="submit" className="btn btn-primary">Agregar Ítem</button>
      </form>

      {msg && <div className="badge badge-info">{msg}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Nombre</th>
              <th>CABYS</th>
              <th>Stock</th>
              <th>CPP (CRC)</th>
              <th>Precio Venta</th>
              <th>Cobertura</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id_item}>
                <td>{it.sku}</td>
                <td>{it.nombre}</td>
                <td className="tabular-nums">{it.codigo_cabys}</td>
                <td className="tabular-nums">{Number(it.stock_actual).toFixed(2)}</td>
                <td className="tabular-nums">₡{Number(it.costo_promedio_ponderado).toFixed(2)}</td>
                <td className="tabular-nums">₡{Number(it.precio_venta_actual).toFixed(2)}</td>
                <td className="tabular-nums">{it.dias_cobertura_estimados} d</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
