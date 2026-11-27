import { useEffect, useState } from 'react';
import api from '../services/api';

export default function GastosAlertasPage() {
  const [gastos, setGastos] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [justificacion, setJustificacion] = useState('');

  const cargar = () => {
    api.get('/gastos').then((r) => setGastos(r.data || [])).catch(() => {});
    api.get('/alertas').then((r) => setAlertas(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

  const resolverAlerta = async (idAlerta) => {
    const texto = justificacion.trim() || 'Revisado y mitigado por gerencia';
    await api.patch(`/alertas/${idAlerta}/resolver`, {
      estado: 'RESUELTA',
      justificacion_cierre: texto,
    });
    setJustificacion('');
    cargar();
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <h1 style={{ fontSize: 24 }}>Gastos Operativos y Alertas de Anomalías</h1>

      <div className="card table-wrap">
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>Alertas ({alertas.length})</h2>
        <input
          className="input"
          placeholder="Justificación para resolver alerta seleccionada..."
          value={justificacion}
          onChange={(e) => setJustificacion(e.target.value)}
          style={{ marginBottom: 12, maxWidth: 460 }}
        />
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Severidad</th>
              <th>Estado</th>
              <th>Detalle</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {alertas.map((a) => (
              <tr key={a.id_alerta}>
                <td>{a.tipo_alerta}</td>
                <td><span className="badge badge-danger">{a.severidad}</span></td>
                <td><span className={`badge ${a.estado === 'RESUELTA' ? 'badge-ok' : 'badge-warn'}`}>{a.estado}</span></td>
                <td>{a.diagnostico_detalle}</td>
                <td>
                  {a.estado !== 'RESUELTA' && (
                    <button type="button" className="btn btn-secondary" onClick={() => resolverAlerta(a.id_alerta)}>
                      Resolver
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>Gastos Registrados ({gastos.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Descripción</th>
              <th>Categoría</th>
              <th>Monto</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {gastos.map((g) => (
              <tr key={g.id_gasto}>
                <td className="tabular-nums">{g.fecha_gasto}</td>
                <td>{g.descripcion}</td>
                <td>{g.categoria?.nombre || '-'}</td>
                <td className="tabular-nums">{g.moneda} {Number(g.monto).toFixed(2)}</td>
                <td><span className="badge badge-info">{g.estado_reconciliacion}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
