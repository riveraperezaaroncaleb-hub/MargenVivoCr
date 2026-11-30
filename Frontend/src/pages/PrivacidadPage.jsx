import { Link } from 'react-router-dom';

export default function PrivacidadPage() {
  return (
    <div style={{ maxWidth: 760, margin: '40px auto', padding: 20 }}>
      <div className="card">
        <h1 style={{ fontSize: 24, marginBottom: 12 }}>Política de Privacidad — Ley N.º 8968</h1>
        <p style={{ color: 'var(--mv-muted)', marginBottom: 12, fontSize: 14 }}>
          En cumplimiento con la Ley de Protección de la Persona frente al Tratamiento de sus Datos Personales
          (Ley N.º 8968 de Costa Rica), MargenVivo recopila únicamente los datos necesarios para la gestión
          operativa, tributaria y financiera de su empresa.
        </p>
        <p style={{ color: 'var(--mv-muted)', marginBottom: 16, fontSize: 14 }}>
          Usted puede ejercer su derecho de acceso, rectificación y supresión/anonimización en cualquier momento desde
          la sección de Perfil. Los registros contables y fiscales se conservan anonimizados por 5 años conforme a la
          normativa de la Dirección General de Tributación (DGT).
        </p>
        <Link to="/" className="btn btn-secondary">Volver al inicio</Link>
      </div>
    </div>
  );
}
