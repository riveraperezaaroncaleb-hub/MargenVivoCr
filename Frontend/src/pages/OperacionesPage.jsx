import { useEffect, useState } from 'react';
import api from '../services/api';

export default function OperacionesPage() {
  const [ventas, setVentas] = useState([]);
  const [compras, setCompras] = useState([]);
  const [items, setItems] = useState([]);
  const [terceros, setTerceros] = useState([]);
  const [ventaForm, setVentaForm] = useState({
    numero_comprobante: '',
    moneda: 'CRC',
    id_item: '',
    cantidad: 1,
    precio_unitario: '',
  });
  const [msg, setMsg] = useState('');

  const cargar = () => {
    api.get('/ventas').then((r) => setVentas(r.data || [])).catch(() => {});
    api.get('/compras').then((r) => setCompras(r.data || [])).catch(() => {});
    api.get('/catalogo/items').then((r) => setItems(r.data || [])).catch(() => {});
    api.get('/terceros').then((r) => setTerceros(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  const registrarVenta = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/ventas', {
        numero_comprobante: ventaForm.numero_comprobante,
        moneda: ventaForm.moneda,
        items: [
          {
            id_item: Number(ventaForm.id_item),
            cantidad: Number(ventaForm.cantidad),
            precio_unitario: Number(ventaForm.precio_unitario),
          },
        ],
      });
      setMsg('Venta bimoneda registrada y margen recalculado.');
      cargar();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Error registrando venta');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <h1 style={{ fontSize: 24 }}>Ventas y Compras Bimoneda (CRC / USD)</h1>

      <form onSubmit={registrarVenta} className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <input
          className="input"
          placeholder="N° Comprobante"
          required
          value={ventaForm.numero_comprobante}
          onChange={(e) => setVentaForm({ ...ventaForm, numero_comprobante: e.target.value })}
        />
        <select className="select" value={ventaForm.moneda} onChange={(e) => setVentaForm({ ...ventaForm, moneda: e.target.value })}>
          <option value="CRC">CRC (₡)</option>
          <option value="USD">USD ($)</option>
        </select>
        <select className="select" required value={ventaForm.id_item} onChange={(e) => setVentaForm({ ...ventaForm, id_item: e.target.value })}>
          <option value="">Seleccionar ítem...</option>
          {items.map((it) => (
            <option key={it.id_item} value={it.id_item}>{it.nombre} (Stock: {it.stock_actual})</option>
          ))}
        </select>
        <input
          className="input"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Cantidad"
          required
          value={ventaForm.cantidad}
          onChange={(e) => setVentaForm({ ...ventaForm, cantidad: e.target.value })}
        />
        <input
          className="input"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Precio Unitario"
          required
          value={ventaForm.precio_unitario}
          onChange={(e) => setVentaForm({ ...ventaForm, precio_unitario: e.target.value })}
        />
        <button type="submit" className="btn btn-primary">Registrar Venta</button>
      </form>

      {msg && <div className="badge badge-info">{msg}</div>}

      <div className="card table-wrap">
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>Historial de Ventas ({ventas.length}) | Compras ({compras.length}) | Terceros ({terceros.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Comprobante</th>
              <th>Moneda</th>
              <th>T/C</th>
              <th>Total CRC</th>
              <th>Margen Neto</th>
              <th>% Margen</th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((v) => (
              <tr key={v.id_venta}>
                <td>{v.numero_comprobante}</td>
                <td>{v.moneda}</td>
                <td className="tabular-nums">{Number(v.tipo_cambio_aplicado).toFixed(2)}</td>
                <td className="tabular-nums">₡{Number(v.total_venta).toFixed(2)}</td>
                <td className="tabular-nums">₡{Number(v.margen_neto_calculado).toFixed(2)}</td>
                <td className="tabular-nums">
                  <span className={`badge ${Number(v.porcentaje_margen) >= 15 ? 'badge-ok' : 'badge-danger'}`}>
                    {Number(v.porcentaje_margen).toFixed(2)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
