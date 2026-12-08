import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDownUp, FolderKanban, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  crearAjusteInventario,
  createCategoriaOperativa,
  createItem,
  deleteCategoriaOperativa,
  deleteItem,
  extractApiError,
  getCategoriasOperativas,
  getItems,
  updateCategoriaOperativa,
  updateItem,
} from '../api/finanzasService';
import { useAuth } from '../context/useAuth';
import { formatCurrency, formatNumber } from '../utils/formatters';

const CRITERIOS_ORDEN = [
  { value: 'nombre', label: 'Nombre' },
  { value: 'stock_actual', label: 'Cantidad / Stock' },
  { value: 'costo_promedio_ponderado', label: 'Costo (CPP)' },
  { value: 'precio_venta', label: 'Precio Venta' },
  { value: 'margen', label: 'Margen (%)' },
  { value: 'dias_cobertura_estimados', label: 'Estado / Cobertura' },
  { value: 'actualizado_en', label: 'Fecha actualización' },
];

export default function InventarioPage() {
  const { user } = useAuth();
  const puedeEscribir = ['Administrador', 'Colaborador'].includes(user?.rol);
  const puedeEliminar = user?.rol === 'Administrador';

  const [items, setItems] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [sortBy, setSortBy] = useState('nombre');
  const [sortDir, setSortDir] = useState('asc');

  const [ajusteItem, setAjusteItem] = useState(null);
  const [ajusteCantidad, setAjusteCantidad] = useState('');
  const [ajusteMotivo, setAjusteMotivo] = useState('');
  const [savingAjuste, setSavingAjuste] = useState(false);

  const [mostrarFormItem, setMostrarFormItem] = useState(false);
  const [editandoItemId, setEditandoItemId] = useState(null);
  const [formItem, setFormItem] = useState({
    id_categoria: '',
    sku: '',
    codigo_cabys: '4111100000000',
    nombre: '',
    tipo_item: 'PRODUCTO',
    unidad_medida: 'Unid',
    precio_venta_actual: '',
    costo_promedio_ponderado: '',
    stock_actual: '',
    stock_minimo: '5',
  });

  const [mostrarCategorias, setMostrarCategorias] = useState(false);
  const [editandoCatId, setEditandoCatId] = useState(null);
  const [formCat, setFormCat] = useState({
    nombre: '',
    tipo: 'PRODUCTO',
    presupuesto_mensual: '0',
    umbral_desviacion_pct: '15',
  });

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorCarga('');
    try {
      const [itemsData, catsData] = await Promise.all([getItems(), getCategoriasOperativas()]);
      setItems(itemsData);
      setCategorias(catsData);
      if (catsData.length > 0) {
        setFormItem((prev) => (prev.id_categoria ? prev : { ...prev, id_categoria: String(catsData[0].id) }));
      }
    } catch (err) {
      setErrorCarga(extractApiError(err, 'No se pudo cargar el inventario y las categorías.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(cargar, 0);
    return () => window.clearTimeout(id);
  }, [cargar]);

  const toggleSort = (campo) => {
    if (sortBy === campo) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(campo);
      setSortDir('asc');
    }
  };

  const filtradosYOrdenados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const filtrados = items.filter((it) => {
      const matchText =
        !q ||
        it.nombre?.toLowerCase().includes(q) ||
        it.sku?.toLowerCase().includes(q) ||
        it.categoria?.nombre?.toLowerCase().includes(q);
      const matchTipo = filtroTipo === 'TODOS' || it.tipo_item === filtroTipo;
      const stock = Number(it.stock_actual || 0);
      const dias = Number(it.dias_cobertura_estimados || 0);
      const matchEstado =
        filtroEstado === 'TODOS' ||
        (filtroEstado === 'CRITICO' && (dias < 7 || stock <= Number(it.stock_minimo || 0))) ||
        (filtroEstado === 'SIN_STOCK' && stock <= 0);
      return matchText && matchTipo && matchEstado;
    });

    const factor = sortDir === 'asc' ? 1 : -1;
    return [...filtrados].sort((a, b) => {
      const getVal = (it) => {
        if (sortBy === 'nombre') return String(it.nombre || '').toLowerCase();
        if (sortBy === 'margen') {
          return it.precio_venta > 0 ? ((it.precio_venta - it.costo_promedio_ponderado) / it.precio_venta) * 100 : 0;
        }
        if (sortBy === 'actualizado_en') return new Date(it.actualizado_en || it.updatedAt || 0).getTime();
        return Number(it[sortBy] || 0);
      };
      const va = getVal(a);
      const vb = getVal(b);
      if (va < vb) return -1 * factor;
      if (va > vb) return 1 * factor;
      return 0;
    });
  }, [items, busqueda, filtroEstado, filtroTipo, sortBy, sortDir]);

  const handleGuardarItem = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formItem,
        id_categoria: Number(formItem.id_categoria),
        precio_venta_actual: Number(formItem.precio_venta_actual || 0),
        costo_promedio_ponderado: Number(formItem.costo_promedio_ponderado || 0),
        stock_actual: Number(formItem.stock_actual || 0),
        stock_minimo: Number(formItem.stock_minimo || 0),
      };
      if (editandoItemId) {
        await updateItem(editandoItemId, payload);
        toast.success('Ítem actualizado correctamente');
      } else {
        await createItem(payload);
        toast.success('Ítem creado correctamente');
      }
      setMostrarFormItem(false);
      setEditandoItemId(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo guardar el ítem'));
    }
  };

  const handleEditarItem = (it) => {
    setEditandoItemId(it.id);
    setFormItem({
      id_categoria: String(it.id_categoria || categorias[0]?.id || ''),
      sku: it.sku || '',
      codigo_cabys: it.codigo_cabys || '4111100000000',
      nombre: it.nombre || '',
      tipo_item: it.tipo_item || 'PRODUCTO',
      unidad_medida: it.unidad_medida || 'Unid',
      precio_venta_actual: String(it.precio_venta ?? ''),
      costo_promedio_ponderado: String(it.costo_promedio_ponderado ?? ''),
      stock_actual: String(it.stock_actual ?? ''),
      stock_minimo: String(it.stock_minimo ?? '0'),
    });
    setMostrarFormItem(true);
  };

  const handleEliminarItem = async (it) => {
    if (!window.confirm(`¿Eliminar el ítem "${it.nombre}"?`)) return;
    try {
      await deleteItem(it.id);
      toast.success('Ítem eliminado');
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo eliminar el ítem'));
    }
  };

  const handleAjusteSubmit = async (e) => {
    e.preventDefault();
    if (!ajusteItem) return;
    setSavingAjuste(true);
    try {
      const res = await crearAjusteInventario({
        id_item: ajusteItem.id,
        cantidad_nueva: Number(ajusteCantidad),
        motivo: ajusteMotivo,
      });
      toast.success(`Ajuste auditado. Impacto: ${formatCurrency(res.impacto_monetario || 0)}`);
      setAjusteItem(null);
      setAjusteCantidad('');
      setAjusteMotivo('');
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar el ajuste'));
    } finally {
      setSavingAjuste(false);
    }
  };

  const handleGuardarCategoria = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formCat,
        presupuesto_mensual: Number(formCat.presupuesto_mensual || 0),
        umbral_desviacion_pct: Number(formCat.umbral_desviacion_pct || 15),
      };
      if (editandoCatId) {
        await updateCategoriaOperativa(editandoCatId, payload);
        toast.success('Categoría actualizada');
      } else {
        await createCategoriaOperativa(payload);
        toast.success('Categoría creada');
      }
      setEditandoCatId(null);
      setFormCat({ nombre: '', tipo: 'PRODUCTO', presupuesto_mensual: '0', umbral_desviacion_pct: '15' });
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo guardar la categoría'));
    }
  };

  const handleEliminarCategoria = async (cat) => {
    if (!window.confirm(`¿Eliminar la categoría "${cat.nombre}"?`)) return;
    try {
      await deleteCategoriaOperativa(cat.id);
      toast.success('Categoría eliminada');
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo eliminar la categoría'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Inventario y Costo Promedio Ponderado</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ordena todo el stock por cantidad, margen, costo, cobertura o fecha y audita ajustes en tiempo real.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {puedeEscribir && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditandoItemId(null);
                  setMostrarFormItem((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nuevo Ítem
              </button>
              <button
                type="button"
                onClick={() => setMostrarCategorias((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
              >
                <FolderKanban className="w-3.5 h-3.5" /> Categorías ({categorias.length})
              </button>
            </>
          )}
        </div>
      </div>

      {/* Barra de búsqueda, filtros y ordenamiento */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <input
          type="text"
          aria-label="Buscar por SKU, nombre o categoría"
          placeholder="Buscar SKU, nombre o categoría..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="flex-1 min-w-52 rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <select
          aria-label="Filtrar por tipo de ítem"
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="TODOS">Todos los tipos</option>
          <option value="PRODUCTO">Productos</option>
          <option value="INSUMO">Insumos</option>
          <option value="SERVICIO">Servicios</option>
        </select>
        <select
          aria-label="Filtrar por estado de stock"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="TODOS">Todo el stock</option>
          <option value="CRITICO">Bajo stock / Runway &lt; 7d</option>
          <option value="SIN_STOCK">Sin stock (0)</option>
        </select>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Ordenar inventario por"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {CRITERIOS_ORDEN.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <ArrowDownUp className="w-3.5 h-3.5" /> {sortDir.toUpperCase()}
          </button>
        </div>
      </div>

      {errorCarga && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between">
          <span>{errorCarga}</span>
          <button type="button" onClick={cargar} className="font-semibold underline cursor-pointer">Reintentar</button>
        </div>
      )}

      {/* CRUD Categorías Operativas */}
      {mostrarCategorias && puedeEscribir && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Administrar Categorías Operativas</h2>
          <form onSubmit={handleGuardarCategoria} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              required
              placeholder="Nombre categoría"
              value={formCat.nombre}
              onChange={(e) => setFormCat({ ...formCat, nombre: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs bg-white dark:bg-slate-950"
            />
            <select
              value={formCat.tipo}
              onChange={(e) => setFormCat({ ...formCat, tipo: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-xs bg-white dark:bg-slate-950"
            >
              <option value="PRODUCTO">PRODUCTO</option>
              <option value="GASTO">GASTO</option>
              <option value="INSUMO">INSUMO</option>
            </select>
            <input
              type="number"
              placeholder="Presupuesto mensual"
              value={formCat.presupuesto_mensual}
              onChange={(e) => setFormCat({ ...formCat, presupuesto_mensual: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs bg-white dark:bg-slate-950"
            />
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-semibold cursor-pointer">
              {editandoCatId ? 'Actualizar' : 'Agregar'}
            </button>
            {editandoCatId && (
              <button
                type="button"
                onClick={() => {
                  setEditandoCatId(null);
                  setFormCat({ nombre: '', tipo: 'PRODUCTO', presupuesto_mensual: '0', umbral_desviacion_pct: '15' });
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            )}
          </form>
          <div className="flex flex-wrap gap-2">
            {categorias.map((c) => (
              <div key={c.id} className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                <span><strong>{c.nombre}</strong> ({c.tipo})</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditandoCatId(c.id);
                    setFormCat({
                      nombre: c.nombre,
                      tipo: c.tipo,
                      presupuesto_mensual: String(c.presupuesto_mensual || 0),
                      umbral_desviacion_pct: String(c.umbral_desviacion_pct || 15),
                    });
                  }}
                  className="text-[#0284C7] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                {puedeEliminar && (
                  <button type="button" onClick={() => handleEliminarCategoria(c)} className="text-rose-600 cursor-pointer">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Form Crear / Editar Ítem */}
      {mostrarFormItem && puedeEscribir && (
        <form onSubmit={handleGuardarItem} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <h2 className="text-sm font-bold">{editandoItemId ? 'Editar Ítem de Catálogo' : 'Nuevo Ítem de Catálogo'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <select
              required
              value={formItem.id_categoria}
              onChange={(e) => setFormItem({ ...formItem, id_categoria: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950"
            >
              <option value="">Seleccione categoría</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
            <input required placeholder="SKU" value={formItem.sku} onChange={(e) => setFormItem({ ...formItem, sku: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950" />
            <input required placeholder="Nombre" value={formItem.nombre} onChange={(e) => setFormItem({ ...formItem, nombre: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950" />
            <input required placeholder="Código CABYS" value={formItem.codigo_cabys} onChange={(e) => setFormItem({ ...formItem, codigo_cabys: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950" />
            <input type="number" step="0.01" placeholder="Precio Venta (CRC)" value={formItem.precio_venta_actual} onChange={(e) => setFormItem({ ...formItem, precio_venta_actual: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950" />
            <input type="number" step="0.01" placeholder="CPP Inicial" value={formItem.costo_promedio_ponderado} disabled={Boolean(editandoItemId)} onChange={(e) => setFormItem({ ...formItem, costo_promedio_ponderado: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950 disabled:opacity-50" />
            <input type="number" step="0.01" placeholder="Stock Inicial" value={formItem.stock_actual} disabled={Boolean(editandoItemId)} onChange={(e) => setFormItem({ ...formItem, stock_actual: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950 disabled:opacity-50" />
            <input type="number" step="0.01" placeholder="Stock Mínimo" value={formItem.stock_minimo} onChange={(e) => setFormItem({ ...formItem, stock_minimo: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 bg-white dark:bg-slate-950" />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-semibold cursor-pointer">
              {editandoItemId ? 'Guardar Cambios' : 'Crear Ítem'}
            </button>
            <button type="button" onClick={() => setMostrarFormItem(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs cursor-pointer">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Form Ajuste Auditado */}
      {ajusteItem && puedeEscribir && (
        <form onSubmit={handleAjusteSubmit} className="bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
              Ajuste Auditado de Stock: {ajusteItem.nombre} (Actual: {formatNumber(ajusteItem.stock_actual, 2)})
            </h2>
            <button type="button" onClick={() => setAjusteItem(null)} className="text-xs underline cursor-pointer">Cerrar</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Nueva cantidad física"
              value={ajusteCantidad}
              onChange={(e) => setAjusteCantidad(e.target.value)}
              className="rounded-lg border border-amber-300 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Motivo auditado (ej. Merma, Conteo físico)"
              value={ajusteMotivo}
              onChange={(e) => setAjusteMotivo(e.target.value)}
              className="rounded-lg border border-amber-300 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button type="submit" disabled={savingAjuste} className="px-4 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              {savingAjuste ? 'Auditando...' : 'Registrar Ajuste'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs dark:bg-slate-900 dark:border-slate-800">
        <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide">
            Catálogo de Productos e Insumos ({filtradosYOrdenados.length})
          </h2>
        </div>
        <div className="p-5 overflow-x-auto dark:bg-slate-950">
          <table className="w-full text-sm text-left dark:text-slate-300">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                <th scope="col" className="py-2.5 pr-4">SKU</th>
                <th scope="col" onClick={() => toggleSort('nombre')} className="py-2.5 pr-4 cursor-pointer hover:text-[#0284C7]">Nombre</th>
                <th scope="col" onClick={() => toggleSort('stock_actual')} className="py-2.5 pr-4 text-right cursor-pointer hover:text-[#0284C7]">Stock Actual</th>
                <th scope="col" onClick={() => toggleSort('costo_promedio_ponderado')} className="py-2.5 pr-4 text-right cursor-pointer hover:text-[#0284C7]">CPP</th>
                <th scope="col" onClick={() => toggleSort('precio_venta')} className="py-2.5 pr-4 text-right cursor-pointer hover:text-[#0284C7]">Precio Venta</th>
                <th scope="col" onClick={() => toggleSort('margen')} className="py-2.5 pr-4 text-right cursor-pointer hover:text-[#0284C7]">Margen Actual</th>
                <th scope="col" onClick={() => toggleSort('dias_cobertura_estimados')} className="py-2.5 pr-4 text-right cursor-pointer hover:text-[#0284C7]">Cobertura</th>
                {puedeEscribir && <th scope="col" className="py-2.5 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={puedeEscribir ? 8 : 7} className="py-6 text-center text-xs text-slate-500">Cargando inventario...</td>
                </tr>
              ) : filtradosYOrdenados.length === 0 ? (
                <tr>
                  <td colSpan={puedeEscribir ? 8 : 7} className="py-6 text-center text-xs text-slate-500">No hay ítems que coincidan con los filtros actuales.</td>
                </tr>
              ) : (
                filtradosYOrdenados.map((it) => {
                  const margenPct =
                    it.precio_venta > 0
                      ? ((it.precio_venta - it.costo_promedio_ponderado) / it.precio_venta) * 100
                      : 0;
                  return (
                    <tr key={it.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400">{it.sku}</td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        <div>{it.nombre}</div>
                        <span className="text-[11px] text-slate-400">{it.categoria?.nombre || it.tipo_item}</span>
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{formatNumber(it.stock_actual, 2)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.costo_promedio_ponderado, 'CRC')}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{formatCurrency(it.precio_venta, 'CRC')}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatNumber(margenPct, 2)}%
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            it.dias_cobertura_estimados < 7
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                          }`}
                        >
                          {it.dias_cobertura_estimados} d
                        </span>
                      </td>
                      {puedeEscribir && (
                        <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setAjusteItem(it);
                              setAjusteCantidad(String(it.stock_actual ?? 0));
                            }}
                            title="Ajustar stock"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 text-amber-700 text-xs hover:bg-amber-50 cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3 h-3" /> Ajustar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditarItem(it)}
                            title="Editar ítem"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          {puedeEliminar && (
                            <button
                              type="button"
                              onClick={() => handleEliminarItem(it)}
                              title="Eliminar ítem"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 text-rose-700 text-xs hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
