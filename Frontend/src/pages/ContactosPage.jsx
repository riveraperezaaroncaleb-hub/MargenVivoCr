import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';
import {
  createCliente,
  createProveedor,
  deleteTercero,
  extractApiError,
  getClientes,
  getProveedores,
  updateTercero,
} from '../api/finanzasService';
import { useAuth } from '../context/useAuth';
import HaciendaLookupInput from '../components/shared/HaciendaLookupInput';

export default function ContactosPage() {
  const { user } = useAuth();
  const puedeEscribir = ['Administrador', 'Colaborador'].includes(user?.rol);
  const puedeEliminar = user?.rol === 'Administrador';
  const [proveedores, setProveedores] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [tipo, setTipo] = useState('PROVEEDOR');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [form, setForm] = useState({
    identificacion: '',
    nombre_legal: '',
    estado_tributario: '',
    actividad_hacienda: '',
    correo: '',
    telefono: '',
    validado_hacienda: false,
  });
  const [submitting, setSubmitting] = useState(false);

  const limpiarForm = () => {
    setEditingId(null);
    setForm({
      identificacion: '',
      nombre_legal: '',
      estado_tributario: '',
      actividad_hacienda: '',
      correo: '',
      telefono: '',
      validado_hacienda: false,
    });
  };

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorCarga('');
    try {
      const [provs, clis] = await Promise.all([getProveedores(), getClientes()]);
      setProveedores(provs);
      setClientes(clis);
    } catch (err) {
      setErrorCarga(extractApiError(err, 'No se pudieron cargar los contactos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(cargar, 0);
    return () => window.clearTimeout(id);
  }, [cargar]);

  const handleHaciendaResolved = (res) => {
    if (res.validado) {
      setForm((prev) => ({
        ...prev,
        identificacion: res.identificacion || prev.identificacion,
        nombre_legal: res.nombre_legal || prev.nombre_legal,
        estado_tributario: res.estado_tributario || '',
        actividad_hacienda: res.actividad_hacienda || '',
        validado_hacienda: true,
      }));
    } else {
      setForm((prev) => ({ ...prev, validado_hacienda: false }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { ...form, consultar_hacienda: false };
      if (editingId) {
        await updateTercero(editingId, payload);
        toast.success('Contacto actualizado correctamente');
      } else if (tipo === 'PROVEEDOR') {
        await createProveedor(payload);
        toast.success('Proveedor guardado correctamente');
      } else {
        await createCliente(payload);
        toast.success('Cliente guardado correctamente');
      }
      limpiarForm();
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo guardar el contacto'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditar = (t) => {
    setEditingId(t.id);
    setForm({
      identificacion: t.identificacion || '',
      nombre_legal: t.nombre_legal || '',
      estado_tributario: t.estado_tributario || '',
      actividad_hacienda: t.actividad_hacienda || '',
      correo: t.correo || '',
      telefono: t.telefono || '',
      validado_hacienda: Boolean(t.validado_hacienda),
    });
  };

  const handleEliminar = async (t) => {
    if (!window.confirm(`¿Eliminar a "${t.nombre_legal}"?`)) return;
    try {
      await deleteTercero(t.id);
      toast.success('Contacto eliminado correctamente');
      if (editingId === t.id) limpiarForm();
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo eliminar el contacto'));
    }
  };

  const listaActual = tipo === 'PROVEEDOR' ? proveedores : clientes;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Contactos y Validación Hacienda CR</h1>
        <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            aria-pressed={tipo === 'PROVEEDOR'}
            onClick={() => setTipo('PROVEEDOR')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tipo === 'PROVEEDOR' ? 'bg-slate-900 text-white dark:bg-[#059669]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Proveedores ({proveedores.length})
          </button>
          <button
            type="button"
            aria-pressed={tipo === 'CLIENTE'}
            onClick={() => setTipo('CLIENTE')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tipo === 'CLIENTE' ? 'bg-slate-900 text-white dark:bg-[#059669]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Clientes ({clientes.length})
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <HaciendaLookupInput
          value={form.identificacion}
          onChange={(val) => setForm({ ...form, identificacion: val })}
          onResolved={handleHaciendaResolved}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            aria-label="Nombre legal o razón social"
            placeholder="Nombre legal o razón social"
            value={form.nombre_legal}
            onChange={(e) => setForm({ ...form, nombre_legal: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
          />
          <input
            type="text"
            aria-label="Actividad económica"
            placeholder="Actividad económica (Hacienda CR)"
            value={form.actividad_hacienda}
            onChange={(e) => setForm({ ...form, actividad_hacienda: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
          />
          <input
            type="email"
            aria-label="Correo electrónico"
            placeholder="Correo electrónico"
            value={form.correo}
            onChange={(e) => setForm({ ...form, correo: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
          />
          <input
            type="text"
            aria-label="Teléfono"
            placeholder="Teléfono"
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={submitting || !puedeEscribir}
            className="px-4 py-2 rounded-lg bg-[#059669] dark:bg-[#059669] hover:bg-[#047857] dark:hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : editingId ? 'Actualizar Contacto' : `Guardar ${tipo === 'PROVEEDOR' ? 'Proveedor' : 'Cliente'}`}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={limpiarForm}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer"
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {errorCarga && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between">
          <span>{errorCarga}</span>
          <button type="button" onClick={cargar} className="font-semibold underline cursor-pointer">Reintentar</button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xs dark:shadow-none">
        <div className="bg-[#0F172A] dark:bg-slate-800 text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">
            Directorio de {tipo === 'PROVEEDOR' ? 'Proveedores' : 'Clientes'} ({listaActual.length})
          </h2>
        </div>
        <div className="p-5 overflow-x-auto dark:bg-slate-950">
          <table className="w-full text-sm text-left text-slate-700 dark:text-slate-200">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 uppercase">
                <th scope="col" className="py-2 pr-4">Identificación</th>
                <th scope="col" className="py-2 pr-4">Nombre Legal</th>
                <th scope="col" className="py-2 pr-4">Estado Tributario</th>
                <th scope="col" className="py-2 pr-4">Validación</th>
                <th scope="col" className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">Cargando directorio...</td>
                </tr>
              ) : listaActual.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">No hay registros en esta categoría.</td>
                </tr>
              ) : (
                listaActual.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-4 font-mono text-xs">{t.identificacion}</td>
                    <td className="py-2 pr-4 font-medium">{t.nombre_legal}</td>
                    <td className="py-2 pr-4">{t.estado_tributario || 'Manual'}</td>
                    <td className="py-2 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          t.validado_hacienda
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {t.validado_hacienda ? 'Hacienda OK' : 'Manual'}
                      </span>
                    </td>
                    <td className="py-2 text-right space-x-2">
                      {puedeEscribir && (
                        <button
                          type="button"
                          onClick={() => handleEditar(t)}
                          title="Editar contacto"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Editar
                        </button>
                      )}
                      {puedeEliminar && (
                        <button
                          type="button"
                          onClick={() => handleEliminar(t)}
                          title="Eliminar contacto"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 text-rose-700 dark:border-rose-800 dark:text-rose-300 text-xs hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
