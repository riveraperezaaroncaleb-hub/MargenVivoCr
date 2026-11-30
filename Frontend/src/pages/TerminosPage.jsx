import { Link } from 'react-router-dom';

export default function TerminosPage() {
  return (
    <div style={{ maxWidth: 760, margin: '40px auto', padding: 20 }}>
      <div className="card">
        <h1 style={{ fontSize: 24, marginBottom: 12 }}>Términos y Condiciones de Uso</h1>
        <p style={{ color: 'var(--mv-muted)', marginBottom: 12, fontSize: 14 }}>
          MargenVivo provee herramientas de control de inventario por Costo Promedio Ponderado (CPP), análisis de
          márgenes CABYS, seguimiento de tipo de cambio BCCR y detección de anomalías financieras para PyMEs.
        </p>
        <p style={{ color: 'var(--mv-muted)', marginBottom: 16, fontSize: 14 }}>
          El usuario es responsable de la veracidad de los comprobantes registrados y del resguardo de sus credenciales.
          Toda acción crítica queda registrada en la bitácora de auditoría.
        </p>
        <Link to="/" className="btn btn-secondary">Volver al inicio</Link>
      </div>
    </div>
  );
}
