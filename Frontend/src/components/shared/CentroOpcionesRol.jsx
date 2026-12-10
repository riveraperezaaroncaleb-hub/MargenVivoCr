import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/useAuth';

export const OPCIONES_POR_ROL = {
  Administrador: [
    { id: 'adm-1', categoria: 'Gobierno y Usuarios', titulo: 'Gestión de usuarios', desc: 'Crear, editar y asignar roles de acceso.', to: '/usuarios' },
    { id: 'adm-2', categoria: 'Gobierno y Usuarios', titulo: 'Control RBAC por rol', desc: 'Revisar permisos de Administrador, Colaborador y Cliente.', to: '/usuarios' },
    { id: 'adm-3', categoria: 'Gobierno y Usuarios', titulo: 'Registro biométrico facial', desc: 'Vincular y probar acceso facial seguro.', to: '/reconocimiento-facial' },
    { id: 'adm-4', categoria: 'Empresa y Finanzas', titulo: 'Perfil de empresa', desc: 'Datos fiscales, cédula jurídica y contacto.', to: '/empresa' },
    { id: 'adm-5', categoria: 'Empresa y Finanzas', titulo: 'Dashboard financiero ejecutivo', desc: 'KPIs de ingresos, egresos, margen y liquidez.', to: '/dashboard' },
    { id: 'adm-6', categoria: 'Empresa y Finanzas', titulo: 'Simulador de tipo de cambio BCCR', desc: 'Proyectar impacto cambiario en márgenes.', to: '/dashboard' },
    { id: 'adm-7', categoria: 'Empresa y Finanzas', titulo: 'Políticas de margen CABYS', desc: 'Definir umbrales mínimos por categoría fiscal.', to: '/dashboard' },
    { id: 'adm-8', categoria: 'Empresa y Finanzas', titulo: 'Resumen ejecutivo automático (WF-02)', desc: 'Consolidar alertas de margen y runway semanal.', to: '/agentes-ia' },
    { id: 'adm-9', categoria: 'Configuración y Seguridad', titulo: 'Configuración general y perfil', desc: 'Preferencias de cuenta, tema e idioma.', to: '/configuracion' },
    { id: 'adm-10', categoria: 'Configuración y Seguridad', titulo: 'Bitácora de accesos y auditoría', desc: 'Trazabilidad completa de eventos y consultas.', to: '/bitacora' },
    { id: 'adm-11', categoria: 'Configuración y Seguridad', titulo: 'Auditoría Ley N.º 8968 (AG-08)', desc: 'Revisar consentimientos SHA-256 y bajas pendientes.', to: '/agentes-ia' },
    { id: 'adm-12', categoria: 'Configuración y Seguridad', titulo: 'Gestión de documentos RAG', desc: 'Publicar manuales internos o públicos para la IA.', to: '/agentes-ia' },
    { id: 'adm-12b', categoria: 'Configuración y Seguridad', titulo: 'Reportes automáticos (IA)', desc: 'Generar reporte contable diario y reporte de empresas nuevas (Markdown).', to: '/reportes-automaticos' },
    { id: 'adm-13', categoria: 'IA y Automatización', titulo: 'Centro completo de 8 Agentes IA', desc: 'Procesos automáticos y chatbots con control PII.', to: '/agentes-ia' },
    { id: 'adm-14', categoria: 'IA y Automatización', titulo: 'Extractor de facturas PDF/XML (AG-01)', desc: 'Subir comprobantes y generar borradores de factura.', to: '/ag01-facturas' },
    { id: 'adm-15', categoria: 'IA y Automatización', titulo: 'Generador de campañas desde idea (AG-03)', desc: 'Convertir una idea en campaña multicanal completa.', to: '/agentes-ia' },
    { id: 'adm-16', categoria: 'IA y Automatización', titulo: 'Clasificador contable de gastos (AG-04)', desc: 'Detectar desviaciones y fugas presupuestarias.', to: '/agentes-ia' },
    { id: 'adm-17', categoria: 'IA y Automatización', titulo: 'Analista de talento y turnos (AG-05)', desc: 'Balancear carga operativa sin exponer PII.', to: '/agentes-ia' },
    { id: 'adm-18', categoria: 'IA y Automatización', titulo: 'Guardián de márgenes y fugas (AG-07)', desc: 'Monitoreo automático de runway menor a 7 días.', to: '/agentes-ia' },
    { id: 'adm-19', categoria: 'IA y Automatización', titulo: 'Ejecución en lote de procesos automáticos', desc: 'Correr diagnósticos automáticos sin chat.', to: '/agentes-ia' },
    { id: 'adm-20', categoria: 'IA y Automatización', titulo: 'Revisión de borradores de factura', desc: 'Aprobar o rechazar facturas extraídas por AG-01.', to: '/ag01-facturas' },
  ],
  Colaborador: [
    { id: 'col-1', categoria: 'Ventas y Facturación', titulo: 'Registrar nueva venta', desc: 'Emitir venta diaria con cálculo de impuestos.', to: '/ventas' },
    { id: 'col-2', categoria: 'Ventas y Facturación', titulo: 'Historial de ventas', desc: 'Consultar tickets, montos y fechas recientes.', to: '/ventas' },
    { id: 'col-3', categoria: 'Ventas y Facturación', titulo: 'Verificación de margen en venta', desc: 'Validar precio frente al costo promedio ponderado.', to: '/ventas' },
    { id: 'col-4', categoria: 'Compras y Proveedores', titulo: 'Registrar compra a proveedor', desc: 'Ingresar mercadería y actualizar costos.', to: '/compras' },
    { id: 'col-5', categoria: 'Compras y Proveedores', titulo: 'Consulta de cédula Hacienda', desc: 'Autocompletar datos fiscales del proveedor.', to: '/compras' },
    { id: 'col-6', categoria: 'Compras y Proveedores', titulo: 'Extraer factura desde PDF/XML (AG-01)', desc: 'Subir factura y crear borrador automático.', to: '/extractor-facturas' },
    { id: 'col-7', categoria: 'Compras y Proveedores', titulo: 'Aprobar borradores de compra', desc: 'Validar líneas e impuestos extraídos del PDF.', to: '/extractor-facturas' },
    { id: 'col-8', categoria: 'Compras y Proveedores', titulo: 'Directorio de contactos operativos', desc: 'Consultar clientes y proveedores frecuentes.', to: '/contactos' },
    { id: 'col-9', categoria: 'Inventario CPP', titulo: 'Control de stock en tiempo real', desc: 'Revisar existencias disponibles por SKU.', to: '/inventario' },
    { id: 'col-10', categoria: 'Inventario CPP', titulo: 'Costo promedio ponderado (CPP)', desc: 'Consultar valuación automática de inventario.', to: '/inventario' },
    { id: 'col-11', categoria: 'Inventario CPP', titulo: 'Detección de stock bajo mínimo', desc: 'Priorizar reposición de artículos críticos.', to: '/inventario' },
    { id: 'col-12', categoria: 'Gastos Operativos', titulo: 'Registrar gasto operativo', desc: 'Cargar alquileres, servicios, planilla y viáticos.', to: '/gastos' },
    { id: 'col-13', categoria: 'Gastos Operativos', titulo: 'Clasificación de gastos con IA (AG-04)', desc: 'Verificar categoría contable y presupuesto.', to: '/extractor-facturas' },
    { id: 'col-14', categoria: 'Gastos Operativos', titulo: 'Control de presupuesto mensual', desc: 'Comparar gasto ejecutado vs umbral asignado.', to: '/gastos' },
    { id: 'col-14b', categoria: 'Gastos Operativos', titulo: 'Reportes automáticos (IA)', desc: 'Generar reporte contable diario en Markdown adaptado a tu rol.', to: '/colaborador-reportes' },
    { id: 'col-15', categoria: 'Alertas y Soporte', titulo: 'Bandeja de alertas de anomalía', desc: 'Atender alertas de margen o gasto atípico.', to: '/alertas' },
    { id: 'col-16', categoria: 'Alertas y Soporte', titulo: 'Resolución guiada de alertas', desc: 'Marcar alertas atendidas con nota operativa.', to: '/alertas' },
    { id: 'col-17', categoria: 'Alertas y Soporte', titulo: 'Consulta RAG de procedimientos (AG-02)', desc: 'Preguntar políticas internas autorizadas.', to: '/extractor-facturas' },
    { id: 'col-18', categoria: 'Alertas y Soporte', titulo: 'Triaje de atención al cliente (AG-06)', desc: 'Clasificar urgencia de mensajes de clientes.', to: '/extractor-facturas' },
  ],
  Cliente: [
    { id: 'cli-1', categoria: 'Catálogo', titulo: 'Explorar catálogo disponible', desc: 'Ver productos activos con precio y disponibilidad.', to: '/catalogo' },
    { id: 'cli-2', categoria: 'Catálogo', titulo: 'Buscar productos por nombre o SKU', desc: 'Filtrado rápido dentro del catálogo público.', to: '/catalogo' },
    { id: 'cli-3', categoria: 'Catálogo', titulo: 'Comparar precios en colones y dólares', desc: 'Visualizar referencias claras de precio.', to: '/catalogo' },
    { id: 'cli-4', categoria: 'Catálogo', titulo: 'Consultar disponibilidad de stock', desc: 'Verificar unidades listas para entrega.', to: '/catalogo' },
    { id: 'cli-5', categoria: 'Mis Compras', titulo: 'Historial de mis compras', desc: 'Consultar pedidos y compras registradas.', to: '/mis-compras' },
    { id: 'cli-6', categoria: 'Mis Compras', titulo: 'Detalle de comprobantes', desc: 'Revisar totales, impuestos y líneas adquiridas.', to: '/mis-compras' },
    { id: 'cli-7', categoria: 'Mis Compras', titulo: 'Seguimiento de estado de pedido', desc: 'Confirmar estado de atención de tus compras.', to: '/mis-compras' },
    { id: 'cli-8', categoria: 'Mis Compras', titulo: 'Resumen mensual de consumo', desc: 'Controlar tus montos acumulados.', to: '/mis-compras' },
    { id: 'cli-8b', categoria: 'Mis Compras', titulo: 'Reportes automáticos (IA)', desc: 'Ver resumen contable diario generado por IA para tu rol.', to: '/cliente-reportes' },
    { id: 'cli-9', categoria: 'Asistente IA', titulo: 'Asistente RAG de preguntas (AG-02)', desc: 'Resolver dudas con documentos públicos y citas.', to: '/asistente' },
    { id: 'cli-10', categoria: 'Asistente IA', titulo: 'Soporte y triaje de consultas (AG-06)', desc: 'Enviar reclamos o consultas con respuesta guiada.', to: '/asistente' },
    { id: 'cli-11', categoria: 'Asistente IA', titulo: 'Consultar políticas de garantía y envío', desc: 'Acceso rápido a documentación oficial.', to: '/asistente' },
    { id: 'cli-12', categoria: 'Asistente IA', titulo: 'Ver fuentes citadas por el asistente', desc: 'Transparencia en cada respuesta generada.', to: '/asistente' },
    { id: 'cli-13', categoria: 'Mi Portal y Privacidad', titulo: 'Actualizar mis datos personales', desc: 'Gestionar nombre y correo de contacto.', to: '/mi-perfil' },
    { id: 'cli-14', categoria: 'Mi Portal y Privacidad', titulo: 'Exportar mis datos (Ley N.º 8968)', desc: 'Descargar tu información personal en JSON.', to: '/mi-perfil' },
    { id: 'cli-15', categoria: 'Mi Portal y Privacidad', titulo: 'Gestionar consentimientos legales', desc: 'Revisar aceptación de términos y privacidad.', to: '/mi-perfil' },
    { id: 'cli-16', categoria: 'Mi Portal y Privacidad', titulo: 'Solicitar eliminación de datos', desc: 'Ejercer derecho de supresión bajo Ley 8968.', to: '/mi-perfil' },
  ],
};

export default function CentroOpcionesRol() {
  const { user } = useAuth();
  const [busqueda, setBusqueda] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState('TODAS');

  const rol = user?.rol || 'Cliente';
  const opciones = OPCIONES_POR_ROL[rol] || OPCIONES_POR_ROL.Cliente;
  const categorias = ['TODAS', ...Array.from(new Set(opciones.map((o) => o.categoria)))];

  const filtradas = opciones.filter((o) => {
    const coincideCat = categoriaActiva === 'TODAS' || o.categoria === categoriaActiva;
    const q = busqueda.trim().toLowerCase();
    const coincideTexto =
      !q ||
      o.titulo.toLowerCase().includes(q) ||
      o.desc.toLowerCase().includes(q) ||
      o.categoria.toLowerCase().includes(q);
    return coincideCat && coincideTexto;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-emerald-600" />
            Centro de Herramientas — {rol} ({opciones.length} opciones)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Accesos rápidos y funciones útiles habilitadas exclusivamente para tu rol.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar herramienta u opción..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categorias.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoriaActiva(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
              categoriaActiva === cat
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtradas.map((op) => (
          <Link
            key={op.id}
            to={op.to}
            className="block p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-sm transition-all"
          >
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {op.categoria}
            </span>
            <h2 className="text-sm font-bold text-slate-900 mt-2">{op.titulo}</h2>
            <p className="text-xs text-slate-600 mt-1">{op.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
