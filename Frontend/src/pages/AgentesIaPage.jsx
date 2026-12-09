import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  FileText,
  Megaphone,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';

const AGENTES_AUTONOMOS = [4, 5, 7];
const INTERVALO_ACTUALIZACION_MS = 2 * 60 * 1000;

function parsearResumen(texto) {
  if (!texto) return null;
  if (typeof texto === 'object') return texto;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function leerArchivoBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado'));
    reader.readAsDataURL(file);
  });
}

export default function AgentesIaPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [agentes, setAgentes] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [seleccionado, setSeleccionado] = useState(null);
  const [contextoTexto, setContextoTexto] = useState('');
  const [campanaForm, setCampanaForm] = useState({
    idea: '',
    canal: 'WhatsApp, Instagram y Correo',
    publico_objetivo: 'Pymes y clientes recurrentes en Costa Rica',
    tono: 'Cercano, claro y orientado a conversión',
  });
  const [archivoFactura, setArchivoFactura] = useState(null);
  const [borradores, setBorradores] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [bitacoraAuto, setBitacoraAuto] = useState([]);
  const [ejecutando, setEjecutando] = useState(false);
  const [ejecutandoLote, setEjecutandoLote] = useState(false);
  const [docsRag, setDocsRag] = useState([]);
  const [docForm, setDocForm] = useState({
    titulo: '',
    categoria_doc: 'Políticas',
    rol_minimo_acceso: 'Cliente',
    fuente_referencia: '',
    contenido_texto: '',
  });

  const rolActual = user?.rol || 'Cliente';
  const puedeFacturas = rolActual === 'Administrador' || rolActual === 'Colaborador';

  const cargarDocsRag = useCallback(() => {
    axiosClient
      .get('/documentos-rag')
      .then((res) => setDocsRag(Array.isArray(res.data) ? res.data : []))
      .catch(() => setDocsRag([]));
  }, []);

  const cargarBorradores = useCallback(() => {
    if (!puedeFacturas) return;
    axiosClient
      .get('/agentes-ia/ag01/borradores')
      .then((res) => setBorradores(Array.isArray(res.data) ? res.data : []))
      .catch(() => setBorradores([]));
  }, [puedeFacturas]);

  useEffect(() => {
    axiosClient
      .get('/agentes-ia')
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : [];
        setAgentes(lista);
        const paramAgente = Number(searchParams.get('agente'));
        const porParam = paramAgente
          ? lista.find((ag) => ag.numero === paramAgente && ag.roles_permitidos?.includes(rolActual))
          : null;
        const permitidos = lista.filter((ag) => ag.roles_permitidos?.includes(rolActual));
        const autonomoPermitido = permitidos.find((ag) => AGENTES_AUTONOMOS.includes(ag.numero));
        setSeleccionado(porParam || autonomoPermitido || permitidos[0] || lista[0] || null);
      })
      .catch(() => toast.error('No se pudo cargar el catálogo de agentes IA'));
    cargarDocsRag();
    cargarBorradores();
  }, [cargarBorradores, cargarDocsRag, rolActual, searchParams]);

  useEffect(() => {
    const tipoParam = searchParams.get('tipo');
    if (tipoParam === 'automaticos') setFiltroTipo('AUTOMATICOS');
    else if (tipoParam === 'chatbots') setFiltroTipo('CHATBOTS');
    const paramAgente = Number(searchParams.get('agente'));
    if (paramAgente && agentes.length > 0) {
      const encontrado = agentes.find((ag) => ag.numero === paramAgente && ag.roles_permitidos?.includes(rolActual));
      if (encontrado) {
        setSeleccionado(encontrado);
        setResultado(null);
      }
    }
  }, [agentes, rolActual, searchParams]);

  useEffect(() => {
    if (!['Administrador', 'Auditor', 'Colaborador'].includes(rolActual)) return undefined;

    let activo = true;
    const cargarBitacora = () => {
      axiosClient
        .get('/agentes-ia/bitacora', { params: { limite: 60 } })
        .then((res) => {
          if (activo) setBitacoraAuto(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => {});
    };

    cargarBitacora();
    const intervalo = setInterval(cargarBitacora, INTERVALO_ACTUALIZACION_MS);
    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, [rolActual]);

  const agentesFiltrados = agentes.filter((ag) => {
    if (filtroTipo === 'CHATBOTS') return Boolean(ag.es_chatbot);
    if (filtroTipo === 'AUTOMATICOS') return !ag.es_chatbot;
    return true;
  });

  const seleccionadoActual =
    seleccionado?.roles_permitidos?.includes(rolActual)
      ? seleccionado
      : agentesFiltrados.find((ag) => ag.roles_permitidos?.includes(rolActual)) ||
        agentes.find((ag) => ag.roles_permitidos?.includes(rolActual)) ||
        seleccionado ||
        null;

  const puedeCrearDoc = rolActual === 'Administrador' || rolActual === 'Auditor';
  const permitidoSeleccionado = Boolean(seleccionadoActual?.roles_permitidos?.includes(rolActual));
  const esAutonomo = Boolean(
    seleccionadoActual && AGENTES_AUTONOMOS.includes(seleccionadoActual.numero)
  );

  let ultimaAutomatica = null;
  if (seleccionadoActual) {
    const registro = bitacoraAuto.find(
      (item) => Number(item.numero_agente) === seleccionadoActual.numero
    );
    if (registro) {
      const salida = parsearResumen(registro.resumen_salida) || {};
      const respaldo = typeof registro.resumen_salida === 'string' ? registro.resumen_salida : '';
      ultimaAutomatica = {
        ...registro,
        diagnostico: salida.diagnostico || respaldo,
        proveedor_modelo: salida.proveedor_modelo || registro.proveedor_modelo,
        estado_ejecucion: salida.estado_ejecucion || registro.estado_ejecucion,
        tokens_consumidos: salida.tokens_consumidos ?? registro.tokens_consumidos,
      };
    }
  }

  const handleCrearDoc = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/documentos-rag', docForm);
      toast.success('Documento agregado a la base RAG');
      setDocForm({
        titulo: '',
        categoria_doc: 'Políticas',
        rol_minimo_acceso: 'Cliente',
        fuente_referencia: '',
        contenido_texto: '',
      });
      cargarDocsRag();
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo guardar el documento');
    }
  };

  const handleSeleccionArchivo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await leerArchivoBase64(file);
      setArchivoFactura({
        nombre_archivo: file.name,
        tipo_mime: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain'),
        archivo_base64: base64,
        tamano_kb: Math.max(1, Math.round(file.size / 1024)),
      });
      toast.success(`Archivo "${file.name}" listo para extraer y crear factura`);
    } catch (err) {
      toast.error(err.message || 'Error leyendo el documento');
    }
  };

  const handleCambiarEstadoBorrador = async (idBorrador, estado) => {
    try {
      await axiosClient.patch(`/agentes-ia/ag01/borradores/${idBorrador}/estado`, { estado });
      toast.success(`Factura #${idBorrador} marcada como ${estado}`);
      cargarBorradores();
      if (resultado?.borrador?.id_borrador === idBorrador) {
        setResultado((prev) => (prev ? { ...prev, borrador: { ...prev.borrador, estado } } : prev));
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo actualizar el borrador');
    }
  };

  const buildContexto = (agente) => {
    const texto = contextoTexto.trim();
    switch (agente.numero) {
      case 1:
        return texto ? { texto_factura: texto } : {};
      case 2:
        return texto ? { consulta: texto } : {};
      case 3:
        return {
          idea: campanaForm.idea.trim() || texto,
          canal: campanaForm.canal.trim(),
          publico_objetivo: campanaForm.publico_objetivo.trim(),
          tono: campanaForm.tono.trim(),
        };
      case 4:
        return texto ? { descripcion: texto } : {};
      case 5:
        return texto ? { perfil_o_metricas: texto } : {};
      case 6:
        return texto ? { mensaje_cliente: texto } : {};
      default:
        return texto ? { nota: texto } : {};
    }
  };

  const handleEjecutar = async (e) => {
    e.preventDefault();
    if (!seleccionadoActual || !permitidoSeleccionado) return;

    if (seleccionadoActual.numero === 3 && !(campanaForm.idea.trim() || contextoTexto.trim())) {
      toast.error('Escribe una idea de campaña para que AG-03 genere la campaña completa');
      return;
    }

    setEjecutando(true);
    setResultado(null);
    try {
      if (seleccionadoActual.numero === 1) {
        const payload = archivoFactura
          ? {
              archivo_base64: archivoFactura.archivo_base64,
              nombre_archivo: archivoFactura.nombre_archivo,
              tipo_mime: archivoFactura.tipo_mime,
              crear_borrador: true,
            }
          : {
              texto_factura: contextoTexto.trim(),
              crear_borrador: true,
            };
        const { data } = await axiosClient.post('/agentes-ia/ag01/extraer', payload, {
          timeout: 60000,
        });
        setResultado(data);
        cargarBorradores();
        toast.success('Factura extraída y borrador generado');
      } else {
        const { data } = await axiosClient.post(
          `/agentes-ia/${seleccionadoActual.numero}/ejecutar`,
          { contexto: buildContexto(seleccionadoActual) },
          { timeout: 60000 }
        );
        setResultado(data);
        toast.success(`${seleccionadoActual.codigo} ejecutado (${data.estado_ejecucion})`);
      }
    } catch (err) {
      const data = err.response?.data;
      const mensaje =
        data?.error ||
        data?.diagnostico ||
        (err.code === 'ECONNABORTED'
          ? 'El agente tardó demasiado en responder. Intenta de nuevo.'
          : 'No fue posible ejecutar el agente');
      toast.error(mensaje);
    } finally {
      setEjecutando(false);
    }
  };

  const handleEjecutarProcesosAutomaticos = async () => {
    setEjecutandoLote(true);
    try {
      const { data } = await axiosClient.post('/agentes-ia/procesos-automaticos/ejecutar', null, {
        timeout: 120000,
      });
      toast.success(`Procesos automáticos ejecutados: ${data.exitosos}/${data.total_ejecutados}`);
      if (Array.isArray(data.resultados) && data.resultados.length > 0) {
        setResultado({
          ...data.resultados[0],
          diagnostico: data.resultados
            .map((r) => `=== ${r.codigo_agente} (${r.estado_ejecucion}) ===\n${r.diagnostico}`)
            .join('\n\n'),
        });
      }
    } catch (err) {
      const data = err.response?.data;
      const mensaje =
        data?.error ||
        data?.diagnostico ||
        (err.code === 'ECONNABORTED'
          ? 'Los procesos automáticos tardaron demasiado. Intenta de nuevo.'
          : 'No se pudieron ejecutar los procesos automáticos');
      toast.error(mensaje);
    } finally {
      setEjecutandoLote(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#059669]" />
            Centro de IA: Procesos Automáticos y Chatbots
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            No todas las IAs son chatbots: distingue flujos automáticos (facturas, campañas, finanzas, auditoría) de asistentes conversacionales ({rolActual})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['TODOS', 'AUTOMATICOS', 'CHATBOTS'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFiltroTipo(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                filtroTipo === tab
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab === 'TODOS' ? 'Todos (8)' : tab === 'AUTOMATICOS' ? 'Procesos Automáticos (6)' : 'Chatbots (2)'}
            </button>
          ))}
          {puedeFacturas && (
            <button
              type="button"
              disabled={ejecutandoLote}
              onClick={handleEjecutarProcesosAutomaticos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              {ejecutandoLote ? 'Ejecutando lote...' : 'Correr procesos automáticos'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5">
          {agentesFiltrados.map((ag) => {
            const permitido = ag.roles_permitidos?.includes(rolActual);
            const activo = seleccionadoActual?.numero === ag.numero;
            return (
              <button
                key={ag.numero}
                type="button"
                disabled={!permitido}
                title={!permitido ? `${ag.codigo} no está habilitado para el rol ${rolActual}` : ag.proposito}
                onClick={() => {
                  if (!permitido) return;
                  setSeleccionado(ag);
                  setResultado(null);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  permitido ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                } ${
                  activo
                    ? 'bg-[#F8FAFC] border-[#059669] shadow-2xs'
                    : 'bg-white border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F172A] text-white">
                    {ag.codigo}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        ag.es_chatbot ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ag.es_chatbot ? 'Chatbot' : 'Proceso Automático'}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                        permitido ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {permitido ? 'Habilitado' : 'Restringido'}
                    </span>
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-900 mt-2">{ag.nombre}</p>
                <p className="text-xs text-slate-600 mt-0.5">{ag.proposito}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 space-y-5">
          {seleccionadoActual && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-bold">
                  {seleccionadoActual.codigo} — {seleccionadoActual.nombre}
                </span>
                <span className="text-xs text-emerald-300">
                  {seleccionadoActual.es_chatbot ? 'Modo Chatbot' : 'Proceso Automático'}
                </span>
              </div>

              {AGENTES_AUTONOMOS.includes(seleccionadoActual.numero) && (
                <div className="border-b border-slate-200 bg-emerald-50/50 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4" />
                      Actualización automática (cada 2 min)
                    </p>
                    {ultimaAutomatica ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                        {ultimaAutomatica.estado_ejecucion} ·{' '}
                        {new Date(ultimaAutomatica.ejecutada_en).toLocaleString('es-CR')}
                      </span>
                    ) : (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-semibold">
                        Esperando primer ciclo
                      </span>
                    )}
                  </div>
                  {ultimaAutomatica?.diagnostico ? (
                    <pre className="whitespace-pre-wrap text-sm text-slate-800 bg-white border border-emerald-200 rounded-lg p-3.5 font-sans max-h-72 overflow-auto">
                      {ultimaAutomatica.diagnostico}
                    </pre>
                  ) : (
                    <p className="text-xs text-slate-600">
                      Este agente se ejecuta solo en el servidor. El resultado aparecerá aquí en un
                      máximo de 2 minutos, sin que tengas que hacer nada.
                    </p>
                  )}
                  {ultimaAutomatica && (
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                      <span>Agente: <strong>{ultimaAutomatica.nombre_agente}</strong></span>
                      <span>Proveedor: <strong>{ultimaAutomatica.proveedor_modelo}</strong></span>
                      <span className="tabular-nums">Tokens: <strong>{ultimaAutomatica.tokens_consumidos}</strong></span>
                    </div>
                  )}
                </div>
              )}

              {!esAutonomo && (
              <form onSubmit={handleEjecutar} className="p-5 space-y-4">
                {!permitidoSeleccionado && (
                  <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3">
                    Este agente no está habilitado para tu rol <strong>{rolActual}</strong>.
                  </div>
                )}

                <div className="text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] rounded-lg p-3 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>
                    <strong>Privacidad Ley 8968:</strong> {seleccionadoActual.proteccion_datos}
                  </span>
                </div>

                {seleccionadoActual.numero === 1 && (
                  <div className="space-y-3 border border-dashed border-emerald-400 rounded-xl p-4 bg-emerald-50/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Upload className="w-4 h-4 text-emerald-700" />
                          Cargar PDF, XML o documento de factura
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Extrae emisor, cédula, fecha, líneas, impuestos y total, y crea un borrador de factura legible.
                        </p>
                      </div>
                      <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                        Seleccionar archivo
                        <input
                          type="file"
                          accept=".pdf,.xml,.txt,.csv"
                          onChange={handleSeleccionArchivo}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {archivoFactura && (
                      <div className="flex items-center justify-between text-xs bg-white border border-emerald-200 rounded-lg px-3 py-2">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                          {archivoFactura.nombre_archivo} ({archivoFactura.tamano_kb} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => setArchivoFactura(null)}
                          className="text-rose-600 hover:underline cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {seleccionadoActual.numero === 3 ? (
                  <div className="space-y-3 bg-emerald-50/40 border border-emerald-200 rounded-xl p-4">
                    <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4 text-emerald-700" />
                      Generador de Campañas: da una idea y la IA crea la campaña completa
                    </p>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tu idea de campaña *
                      </label>
                      <textarea
                        rows={3}
                        value={campanaForm.idea}
                        onChange={(e) => setCampanaForm({ ...campanaForm, idea: e.target.value })}
                        placeholder="Ej. Promo de quincena 2x1 en combos de café y repostería para atraer oficinas cercanas"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Canal (WhatsApp, IG...)"
                        value={campanaForm.canal}
                        onChange={(e) => setCampanaForm({ ...campanaForm, canal: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Público objetivo"
                        value={campanaForm.publico_objetivo}
                        onChange={(e) => setCampanaForm({ ...campanaForm, publico_objetivo: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Tono de marca"
                        value={campanaForm.tono}
                        onChange={(e) => setCampanaForm({ ...campanaForm, tono: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {seleccionadoActual.numero === 1
                        ? 'O pega el texto / XML de la factura'
                        : 'Contexto o consulta para el agente'}
                    </label>
                    <textarea
                      rows={4}
                      value={contextoTexto}
                      onChange={(e) => setContextoTexto(e.target.value)}
                      placeholder="Ej. Consulta RAG, texto OCR/XML de factura, descripción de gasto o mensaje de cliente..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={ejecutando || !permitidoSeleccionado}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {seleccionadoActual.numero === 3 ? <Sparkles className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {ejecutando
                    ? 'Procesando...'
                    : seleccionadoActual.numero === 1
                      ? 'Extraer y crear factura'
                      : seleccionadoActual.numero === 3
                        ? 'Generar campaña completa'
                        : `Ejecutar ${seleccionadoActual.codigo}`}
                </button>
              </form>
              )}

              {resultado && (
                <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-4">
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>Proveedor: <strong>{resultado.proveedor_modelo}</strong></span>
                    <span>Estado: <strong>{resultado.estado_ejecucion}</strong></span>
                    <span className="tabular-nums">Latencia: <strong>{resultado.latencia_ms} ms</strong></span>
                    <span className="tabular-nums">Tokens: <strong>{resultado.tokens_consumidos}</strong></span>
                  </div>

                  {resultado.factura_formateada && (
                    <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-emerald-700 font-bold">
                            Factura creada ({resultado.factura_formateada.encabezado.formato_origen})
                          </p>
                          <h3 className="text-base font-bold text-slate-900">
                            {resultado.factura_formateada.encabezado.emisor || 'Emisor no especificado'}
                          </h3>
                          <p className="text-xs text-slate-600">
                            Cédula: {resultado.factura_formateada.encabezado.cedula || 'N/D'} · N.º{' '}
                            {resultado.factura_formateada.encabezado.numero_factura || 'S/N'} · Fecha:{' '}
                            {resultado.factura_formateada.encabezado.fecha || 'N/D'}
                          </p>
                        </div>
                        {resultado.borrador && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                              Borrador #{resultado.borrador.id_borrador}: {resultado.borrador.estado}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCambiarEstadoBorrador(resultado.borrador.id_borrador, 'APROBADO')}
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                              title="Aprobar factura"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCambiarEstadoBorrador(resultado.borrador.id_borrador, 'RECHAZADO')}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              title="Rechazar factura"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-left text-slate-500 border-b border-slate-200">
                              <th className="py-1.5">Descripción</th>
                              <th className="py-1.5 text-right">Cant.</th>
                              <th className="py-1.5 text-right">Precio Unit.</th>
                              <th className="py-1.5 text-right">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(resultado.factura_formateada.lineas || []).map((l, idx) => (
                              <tr key={idx} className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-800">{l.descripcion}</td>
                                <td className="py-1.5 text-right tabular-nums">{l.cantidad}</td>
                                <td className="py-1.5 text-right tabular-nums">{l.precio_unitario}</td>
                                <td className="py-1.5 text-right tabular-nums">{l.subtotal}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap justify-end gap-4 text-xs pt-2 border-t border-slate-100">
                        <span>Subtotal: <strong>{resultado.factura_formateada.totales.subtotal}</strong></span>
                        <span>Impuestos: <strong>{resultado.factura_formateada.totales.impuestos}</strong></span>
                        <span className="text-sm text-emerald-700">
                          Total: <strong>{resultado.factura_formateada.totales.total}</strong>
                        </span>
                      </div>
                    </div>
                  )}

                  <pre className="whitespace-pre-wrap text-sm text-slate-800 bg-white border border-slate-200 rounded-lg p-3.5 font-sans">
                    {resultado.diagnostico}
                  </pre>

                  {resultado.datos?.coincidencias?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#0F172A]">Fuentes RAG citadas:</p>
                      {resultado.datos.coincidencias.map((c) => (
                        <div key={c.id_documento} className="text-xs bg-[#F8FAFC] border border-slate-200 rounded p-2">
                          <strong>{c.titulo}</strong> ({c.categoria_doc})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {puedeFacturas && borradores.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="bg-[#0F172A] text-white px-5 py-3 text-sm font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                Facturas creadas desde PDF/XML ({borradores.length})
              </div>
              <div className="p-4 space-y-2">
                {borradores.slice(0, 5).map((b) => (
                  <div key={b.id_borrador} className="text-xs border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {b.emisor || 'Emisor N/D'} · {b.numero_factura || `Borrador #${b.id_borrador}`}
                      </p>
                      <p className="text-slate-500">
                        Total: {b.moneda} {b.total} · Origen: {b.origen_archivo || 'texto'}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      {b.estado}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Base de conocimiento RAG */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Base Documental RAG ({docsRag.length} documentos autorizados)
              </span>
            </div>
            <div className="p-5 space-y-4">
              {docsRag.length > 0 && (
                <div className="grid gap-2">
                  {docsRag.map((d) => (
                    <div key={d.id_documento} className="text-xs border border-slate-200 bg-[#F8FAFC] rounded-lg p-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{d.titulo}</p>
                        <p className="text-slate-600">{d.categoria_doc} · Ref: {d.fuente_referencia || 'N/A'}</p>
                      </div>
                      <span className="px-2 py-0.5 h-fit rounded-full bg-sky-50 text-[#0F172A] font-semibold">
                        {d.rol_minimo_acceso}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {puedeCrearDoc && (
                <form onSubmit={handleCrearDoc} className="border-t border-slate-200 pt-4 space-y-2.5">
                  <p className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Cargar nuevo documento para RAG (AG-02)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Título del documento"
                      value={docForm.titulo}
                      onChange={(e) => setDocForm({ ...docForm, titulo: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Categoría"
                      value={docForm.categoria_doc}
                      onChange={(e) => setDocForm({ ...docForm, categoria_doc: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={docForm.rol_minimo_acceso}
                      onChange={(e) => setDocForm({ ...docForm, rol_minimo_acceso: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    >
                      <option value="Cliente">Acceso: Cliente+</option>
                      <option value="Colaborador">Acceso: Colaborador+</option>
                      <option value="Auditor">Acceso: Auditor+</option>
                      <option value="Administrador">Acceso: Solo Admin</option>
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    required
                    placeholder="Contenido del manual, política o ficha técnica..."
                    value={docForm.contenido_texto}
                    onChange={(e) => setDocForm({ ...docForm, contenido_texto: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Guardar Documento RAG
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
