import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function PerfilPage() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleBaja = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const { data } = await api.post('/gobernanza/solicitud-baja', { password, motivo });
      setMsg(data.message);
      setTimeout(() => {
        logout();
        navigate('/login');
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo procesar la solicitud de baja');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 640 }}>
      <h1 style={{ fontSize: 24 }}>Perfil y Gobernanza de Datos (Ley N.º 8968)</h1>

      <div className="card">
        <p><strong>Nombre:</strong> {usuario?.nombre_completo}</p>
        <p><strong>Correo:</strong> {usuario?.correo}</p>
        <p><strong>Rol:</strong> {usuario?.rol}</p>
      </div>

      <form onSubmit={handleBaja} className="card" style={{ borderColor: '#FECACA' }}>
        <h2 style={{ fontSize: 18, color: 'var(--mv-red)', marginBottom: 8 }}>
          Solicitar Baja y Anonimización de Cuenta
        </h2>
        <p style={{ fontSize: 13, color: 'var(--mv-muted)', marginBottom: 14 }}>
          Sus datos personales serán anonimizados inmediatamente. Se mantendrá constancia contable/fiscal por 5 años
          conforme a la normativa DGT de Costa Rica.
        </p>

        {msg && <div className="badge badge-ok" style={{ marginBottom: 10 }}>{msg}</div>}
        {error && <div className="badge badge-danger" style={{ marginBottom: 10 }}>{error}</div>}

        <div style={{ display: 'grid', gap: 10 }}>
          <input
            className="input"
            type="password"
            required
            placeholder="Confirma tu contraseña actual"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <textarea
            className="textarea"
            rows={3}
            required
            placeholder="Motivo de la solicitud de eliminación..."
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <button type="submit" className="btn btn-danger">
            Confirmar Anonimización de Cuenta
          </button>
        </div>
      </form>
    </div>
  );
}
