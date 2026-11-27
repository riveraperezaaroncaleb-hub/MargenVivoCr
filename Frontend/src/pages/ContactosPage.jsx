import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { createCliente, createProveedor, getClientes, getProveedores } from '../api/finanzasService';
import HaciendaLookupInput from '../components/shared/HaciendaLookupInput';

export default function ContactosPage() {
  const [proveedores, setProveedores] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [tipo, setTipo] = useState('PROVEEDOR');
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

  const cargar = () => {
    getProveedores().then(setProveedores).catch(() => {});
    getClientes().then(setClientes).catch(() => {});
  };

  useEffect(() => {
    cargar();
  }, []);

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
      if (tipo === 'PROVEEDOR') {
        await createProveedor(payload);
      } else {
        await createCliente(payload);
      }
      toast.success(`${tipo === 'PROVEEDOR' ? 'Proveedor' : 'Cliente'} guardado correctamente`);
      setForm({
        identificacion: '',
        nombre_legal: '',
        estado_tributario: '',
        actividad_hacienda: '',
        correo: '',
        telefono: '',
        validado_hacienda: false,
      });
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error guardando contacto');
    } finally {
      setSubmitting(false);
    }
  };

  const listaActual = tipo === 'PROVEEDOR' ? proveedores : clientes;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Contactos y Validación Hacienda CR</h1>
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1">
          <button
            type="button"
            onClick={() => setTipo('PROVEEDOR')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tipo === 'PROVEEDOR' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Proveedores ({proveedores.length})
          </button>
          <button
            type="button"
            onClick={() => setTipo('CLIENTE')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tipo === 'CLIENTE' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Clientes ({clientes.length})
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <HaciendaLookupInput
          value={form.identificacion}
          onChange={(val) => setForm({ ...form, identificacion: val })}
          onResolved={handleHaciendaResolved}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            placeholder="Nombre legal o razón social"
            value={form.nombre_legal}
            onChange={(e) => setForm({ ...form, nombre_legal: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Actividad económica (Hacienda CR)"
            value={form.actividad_hacienda}
            onChange={(e) => setForm({ ...form, actividad_hacienda: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Correo electrónico"
            value={form.correo}
            onChange={(e) => setForm({ ...form, correo: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Teléfono"
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Guardando...' : `Guardar ${tipo === 'PROVEEDOR' ? 'Proveedor' : 'Cliente'}`}
        </button>
      </form>

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
        <div className="bg-[#0F294A] text-white px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wide">
            Directorio de {tipo === 'PROVEEDOR' ? 'Proveedores' : 'Clientes'} ({listaActual.length})
          </h2>
        </div>
        <div className="p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <th className="py-2 pr-4">Identificación</th>
              <th className="py-2 pr-4">Nombre Legal</th>
              <th className="py-2 pr-4">Estado Tributario</th>
              <th className="py-2">Validación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listaActual.map((t) => (
              <tr key={t.id}>
                <td className="py-2 pr-4 font-mono text-xs">{t.identificacion}</td>
                <td className="py-2 pr-4 font-medium">{t.nombre_legal}</td>
                <td className="py-2 pr-4">{t.estado_tributario || 'Manual'}</td>
                <td className="py-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      t.validado_hacienda ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.validado_hacienda ? 'Hacienda OK' : 'Manual'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
