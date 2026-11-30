import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    id_empresa: 1,
    nombre_completo: '',
    correo: '',
    identificacion: '',
    codigo_invitacion: '',
    password: '',
    acepto_terminos: false,
    acepto_privacidad: false,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ ...form, id_empresa: Number(form.id_empresa) });
      navigate('/login');
    } catch (err) {
      const detalles = err.response?.data?.detalles;
      setError(detalles ? detalles.map((d) => d.mensaje || d).join(' | ') : err.response?.data?.error || 'Error al registrar');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <form onSubmit={handleSubmit} className="card" style={{ width: '100%', maxWidth: 460 }}>
        <h1 style={{ fontSize: 24, marginBottom: 6 }}>Crear cuenta</h1>
        <p style={{ color: 'var(--mv-muted)', fontSize: 14, marginBottom: 18 }}>
          Registro protegido bajo Ley N.º 8968 (Costa Rica)
        </p>

        {error && (
          <div className="badge badge-danger" style={{ display: 'block', padding: 10, marginBottom: 14, borderRadius: 8 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'grid', gap: 12 }}>
          <input
            className="input"
            placeholder="Nombre completo"
            required
            value={form.nombre_completo}
            onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
          />
          <input
            className="input"
            type="email"
            placeholder="Correo electrónico"
            required
            value={form.correo}
            onChange={(e) => setForm({ ...form, correo: e.target.value })}
          />
          <input
            className="input"
            placeholder="Cédula CR (ej. 1-1456-0789)"
            required
            value={form.identificacion}
            onChange={(e) => setForm({ ...form, identificacion: e.target.value })}
          />
          <input
            className="input"
            type="password"
            placeholder="Contraseña (mín. 8 chars, Mayús, Minús, Núm, Símb)"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <input
            className="input"
            type="number"
            min="1"
            placeholder="ID Empresa"
            required
            value={form.id_empresa}
            onChange={(e) => setForm({ ...form, id_empresa: e.target.value })}
          />
          <input
            className="input"
            type="password"
            placeholder="Código de invitación"
            required
            value={form.codigo_invitacion}
            onChange={(e) => setForm({ ...form, codigo_invitacion: e.target.value })}
          />

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              required
              checked={form.acepto_terminos}
              onChange={(e) => setForm({ ...form, acepto_terminos: e.target.checked })}
            />
            Acepto los <Link to="/terminos" style={{ color: 'var(--mv-sky)' }}>Términos de Uso</Link>
          </label>

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              required
              checked={form.acepto_privacidad}
              onChange={(e) => setForm({ ...form, acepto_privacidad: e.target.checked })}
            />
            Acepto la <Link to="/privacidad" style={{ color: 'var(--mv-sky)' }}>Política de Privacidad (Ley N.º 8968)</Link>
          </label>
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 18 }} disabled={submitting}>
          {submitting ? 'Registrando...' : 'Registrarme'}
        </button>

        <p style={{ marginTop: 14, fontSize: 13, textAlign: 'center', color: 'var(--mv-muted)' }}>
          ¿Ya tienes cuenta? <Link to="/login" style={{ color: 'var(--mv-sky)' }}>Inicia sesión</Link>
        </p>
      </form>
    </div>
  );
}
