import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

// MK-11: vista de solo lectura para Administrador y Auditor. El backend aplica el mismo control de rol.
function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toLocaleString('es-CR');
}

function resumenCambio(detalle) {
  if (!detalle) return '—';
  if (typeof detalle === 'string') return detalle;
  try {
    return JSON.stringify(detalle);
  } catch {
    return '—';
  }
}

export default function BitacoraPage() {
  const [eventos, setEventos] = useState([]);
  const [tiposCambio, setTiposCambio] = useState([]);
  const [ejecuciones, setEjecuciones] = useState([]);
  const [errores, setErrores] = useState({});
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      const pedidos = {
        eventos: axiosClient.get('/bitacora-accesos', { params: { limite: 100 } }),
        tiposCambio: axiosClient.get('/indicadores-economicos'),
        ejecuciones: axiosClient.get('/ejecuciones-n8n'),
      };
      const resultados = await Promise.allSettled(Object.values(pedidos));
      if (!activo) return;

      const nuevosErrores = {};
      const claves = Object.keys(pedidos);
      resultados.forEach((resultado, i) => {
        const clave = claves[i];
        if (resultado.status === 'rejected') {
          nuevosErrores[clave] = resultado.reason?.response?.data?.error || 'No se pudo cargar esta sección';
        }
      });
      if (resultados[0].status === 'fulfilled') setEventos(resultados[0].value.data);
      if (resultados[1].status === 'fulfilled') setTiposCambio(resultados[1].value.data);
      if (resultados[2].status === 'fulfilled') setEjecuciones(resultados[2].value.data);
      setErrores(nuevosErrores);
      setCargando(false);
    }
    cargar();
    return () => {
      activo = false;
    };
  }, []);

  if (cargando) return <p className="text-sm text-slate-500">Cargando bitácora...</p>;

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <h1 style={{ fontSize: 24 }}>Bitácora de auditoría</h1>
      <p style={{ fontSize: 13, color: 'var(--mv-muted)' }}>Consulta de solo lectura. Los registros no se pueden modificar desde esta vista.</p>

      <section className="card" aria-labelledby="bitacora-eventos">
        <h2 id="bitacora-eventos" style={{ fontSize: 18, marginBottom: 10 }}>Historial de eventos (cronológico)</h2>
        {errores.eventos && <div className="badge badge-danger">{errores.eventos}</div>}
        {!errores.eventos && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', fontSize: 13 }}>
              <thead>
                <tr>
                  <th align="left">Fecha</th>
                  <th align="left">Evento</th>
                  <th align="left">Usuario</th>
                  <th align="left">Antes / después</th>
                </tr>
              </thead>
              <tbody>
                {eventos.length === 0 && (
                  <tr><td colSpan={4}>Sin eventos registrados.</td></tr>
                )}
                {eventos.map((ev) => (
                  <tr key={ev.id_bitacora ?? `${ev.ocurrido_en}-${ev.tipo_evento}`}>
                    <td>{formatearFecha(ev.ocurrido_en)}</td>
                    <td>{ev.tipo_evento}</td>
                    <td>{ev.usuario?.nombre_completo || ev.id_usuario || '—'}</td>
                    <td style={{ wordBreak: 'break-word' }}>{resumenCambio(ev.detalle_cambio)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="bitacora-tc">
        <h2 id="bitacora-tc" style={{ fontSize: 18, marginBottom: 10 }}>Histórico de tipos de cambio</h2>
        {errores.tiposCambio && <div className="badge badge-danger">{errores.tiposCambio}</div>}
        {!errores.tiposCambio && (
          <table style={{ width: '100%', fontSize: 13 }}>
            <thead>
              <tr>
                <th align="left">Fecha</th>
                <th align="right">Compra (₡)</th>
                <th align="right">Venta (₡)</th>
                <th align="left">Fuente</th>
              </tr>
            </thead>
            <tbody>
              {tiposCambio.length === 0 && <tr><td colSpan={4}>Sin tipos de cambio guardados.</td></tr>}
              {tiposCambio.map((tc) => (
                <tr key={tc.id_indicador ?? tc.fecha_referencia}>
                  <td>{tc.fecha_referencia}</td>
                  <td align="right">{tc.tipo_cambio_compra ?? '—'}</td>
                  <td align="right">{tc.tipo_cambio_venta ?? '—'}</td>
                  <td>{tc.fuente}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card" aria-labelledby="bitacora-n8n">
        <h2 id="bitacora-n8n" style={{ fontSize: 18, marginBottom: 10 }}>Ejecuciones de n8n</h2>
        {errores.ejecuciones && <div className="badge badge-danger">{errores.ejecuciones}</div>}
        {!errores.ejecuciones && (
          <table style={{ width: '100%', fontSize: 13 }}>
            <thead>
              <tr>
                <th align="left">Workflow</th>
                <th align="left">Estado</th>
                <th align="left">Ejecutada</th>
              </tr>
            </thead>
            <tbody>
              {ejecuciones.length === 0 && <tr><td colSpan={3}>Sin ejecuciones registradas.</td></tr>}
              {ejecuciones.map((ej) => (
                <tr key={ej.id_ejecucion ?? `${ej.workflow_codigo}-${ej.ejecutada_en}`}>
                  <td>{ej.workflow_codigo}</td>
                  <td>{ej.estado}</td>
                  <td>{formatearFecha(ej.ejecutada_en)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
