import { useCallback, useEffect, useState } from 'react';
import { UserPlus, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';

const ROLES = ['Administrador', 'Colaborador', 'Auditor', 'Cliente'];

export default function UsuariosPage() {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [form, setForm] = useState({
    nombre_completo: '',
    correo: '',
    identificacion: '',
    departamento_area: '',
    nombre_rol: 'Colaborador',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { data } = await axiosClient.get('/usuarios');
      setUsuarios(Array.isArray(data) ? data : []);
    } catch {
      toast.error('No se pudieron cargar los usuarios');
    }
  }, []);

  useEffect(() => {
    if (user?.rol === 'Administrador' || user?.rol === 'Auditor') {
      Promise.resolve().then(cargar);
    }
  }, [cargar, user]);

  if (user?.rol !== 'Administrador') {
    return (
      <div className="bg-white rounded-xl border border-blue-100 p-6 text-sm text-slate-600">
        Esta sección es exclusiva para usuarios con rol <strong>Administrador</strong>.
      </div>
    );
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await axiosClient.post('/usuarios', form);
      toast.success('Usuario creado y rol asignado correctamente');
      setForm({
        nombre_completo: '',
        correo: '',
        identificacion: '',
        departamento_area: '',
        nombre_rol: 'Colaborador',
        password: '',
      });
      cargar();
    } catch (err) {
      const detalles = err.response?.data?.detalles;
      const msg = Array.isArray(detalles)
        ? detalles.map((d) => d.mensaje || d).join(' | ')
        : err.response?.data?.error || 'Error al crear usuario';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleEstado = async (u) => {
    if (u.estado === 'ANONIMIZADO') return;
    const nuevoEstado = u.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    try {
      await axiosClient.put(`/usuarios/${u.id_usuario}`, { estado: nuevoEstado });
      toast.success(`Usuario ${nuevoEstado.toLowerCase()}`);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo actualizar el estado');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-blue-950 flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-blue-700" />
            Gestión de Usuarios y Roles
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Alta controlada de cuentas internas y clientes con aislamiento por empresa (#{user?.id_empresa})
          </p>
        </div>
      </div>

      {/* Formulario crear usuario */}
      <form onSubmit={handleCreate} className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-300" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Crear Nuevo Usuario</h2>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
            <input
              type="text"
              required
              minLength={3}
              value={form.nombre_completo}
              onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
              placeholder="Ej. María Pérez Rojas"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico</label>
            <input
              type="email"
              required
              value={form.correo}
              onChange={(e) => setForm({ ...form, correo: e.target.value })}
              placeholder="usuario@empresa.cr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Identificación (Cédula CR)</label>
            <input
              type="text"
              required
              value={form.identificacion}
              onChange={(e) => setForm({ ...form, identificacion: e.target.value })}
              placeholder="1-1456-0789"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Departamento / Área</label>
            <input
              type="text"
              value={form.departamento_area}
              onChange={(e) => setForm({ ...form, departamento_area: e.target.value })}
              placeholder="Finanzas, Ventas, Bodega..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Rol asignado</label>
            <select
              value={form.nombre_rol}
              onChange={(e) => setForm({ ...form, nombre_rol: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contraseña temporal (mín. 8, Mayús, Minús, Núm, Símb)
            </label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Ej. Margen#2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="px-5 pb-5">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Creando usuario...' : 'Crear Usuario'}
          </button>
        </div>
      </form>

      {/* Tabla de usuarios */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">
            Usuarios Registrados ({usuarios.length})
          </h2>
        </div>
        <div className="p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-blue-100 text-xs text-blue-900/70 uppercase">
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4">Correo</th>
                <th className="py-2 pr-4">Identificación</th>
                <th className="py-2 pr-4">Rol</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuarios.map((u) => {
                const rolNombre = u.roles?.[0]?.nombre_rol || '-';
                return (
                  <tr key={u.id_usuario} className="hover:bg-blue-50/30">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{u.nombre_completo}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{u.correo}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{u.identificacion}</td>
                    <td className="py-2.5 pr-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                        {rolNombre}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          u.estado === 'ACTIVO'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {u.estado}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {u.estado !== 'ANONIMIZADO' && Number(u.id_usuario) !== Number(user?.id) && (
                        <button
                          type="button"
                          onClick={() => toggleEstado(u)}
                          className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-100 cursor-pointer"
                        >
                          {u.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
