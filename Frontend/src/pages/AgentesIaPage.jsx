import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Bot, Play, Plus, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/useAuth';

export default function AgentesIaPage() {
  const { user } = useAuth();
  const [agentes, setAgentes] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [contextoTexto, setContextoTexto] = useState('');
  const [resultado, setResultado] = useState(null);
  const [ejecutando, setEjecutando] = useState(false);
  const [docsRag, setDocsRag] = useState([]);
  const [docForm, setDocForm] = useState({
    titulo: '',
    categoria_doc: 'Políticas',
    rol_minimo_acceso: 'Cliente',
    fuente_referencia: '',
    contenido_texto: '',
  });

  const rolActual = user?.rol || 'Cliente';

  const cargarDocsRag = useCallback(() => {
    axiosClient
      .get('/documentos-rag')
      .then((res) => setDocsRag(Array.isArray(res.data) ? res.data : []))
      .catch(() => setDocsRag([]));
  }, []);

  useEffect(() => {
    axiosClient
      .get('/agentes-ia')
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : [];
        setAgentes(lista);
        setSeleccionado(lista.find((ag) => ag.roles_permitidos?.includes(rolActual)) || lista[0] || null);
      })
      .catch(() => toast.error('No se pudo cargar el catálogo de agentes IA'));
    cargarDocsRag();
  }, [cargarDocsRag, rolActual]);

  const seleccionadoActual =
    seleccionado?.roles_permitidos?.includes(rolActual)
      ? seleccionado
      : agentes.find((ag) => ag.roles_permitidos?.includes(rolActual)) || seleccionado || null;
  const puedeCrearDoc = rolActual === 'Administrador' || rolActual === 'Auditor';
  const permitidoSeleccionado = Boolean(seleccionadoActual?.roles_permitidos?.includes(rolActual));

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

  const buildContexto = (agente) => {
    const texto = contextoTexto.trim();
    if (!texto) return {};
    switch (agente.numero) {
      case 1:
        return { texto_factura: texto };
      case 2:
        return { consulta: texto };
      case 3:
        return { canal: texto };
      case 4:
        return { descripcion: texto };
      case 5:
        return { perfil_o_metricas: texto };
      case 6:
        return { mensaje_cliente: texto };
      default:
        return { nota: texto };
    }
  };

  const handleEjecutar = async (e) => {
    e.preventDefault();
    if (!seleccionadoActual || !permitidoSeleccionado) return;
    setEjecutando(true);
    setResultado(null);
    try {
      const { data } = await axiosClient.post(`/agentes-ia/${seleccionadoActual.numero}/ejecutar`, {
        contexto: buildContexto(seleccionadoActual),
      });
      setResultado(data);
      toast.success(`${seleccionadoActual.codigo} ejecutado (${data.estado_ejecucion})`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'No fue posible ejecutar el agente');
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#0284C7]" />
            Centro de Agentes IA (8 Agentes)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Ejecución auditada con sanitización PII (Ley N.º 8968) y control por rol ({rolActual})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Lista de los 8 agentes */}
        <div className="lg:col-span-5 space-y-2.5">
          {agentes.map((ag) => {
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
                    ? 'bg-[#F8FAFC] border-[#0284C7] shadow-2xs'
                    : 'bg-white border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F172A] text-white">
                    {ag.codigo}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {ag.es_chatbot ? 'Chatbot' : 'Pipeline'}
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

        {/* Panel de ejecución */}
        <div className="lg:col-span-7">
          {seleccionadoActual && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-bold">
                  {seleccionadoActual.codigo} — {seleccionadoActual.nombre}
                </span>
                <span className="text-xs text-slate-200">
                  Roles: {seleccionadoActual.roles_permitidos?.join(', ')}
                </span>
              </div>

              <form onSubmit={handleEjecutar} className="p-5 space-y-4">
                {!permitidoSeleccionado && (
                  <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3">
                    Este agente no está habilitado para tu rol <strong>{rolActual}</strong>. Selecciona uno marcado como
                    Habilitado.
                  </div>
                )}

                <div className="text-xs bg-[#F8FAFC] border border-slate-200 text-[#0F172A] rounded-lg p-3 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>
                    <strong>Privacidad Ley 8968:</strong> {seleccionadoActual.proteccion_datos}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contexto / entrada para el agente (opcional para diagnósticos automáticos)
                  </label>
                  <textarea
                    rows={4}
                    value={contextoTexto}
                    onChange={(e) => setContextoTexto(e.target.value)}
                    placeholder="Ej. Texto de factura OCR, consulta RAG, canal comercial, descripción de gasto o mensaje de cliente..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={ejecutando || !permitidoSeleccionado}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4" />
                  {ejecutando ? 'Ejecutando agente...' : `Ejecutar ${seleccionadoActual.codigo}`}
                </button>
              </form>

              {resultado && (
                <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-3">
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>
                      Proveedor: <strong>{resultado.proveedor_modelo}</strong>
                    </span>
                    <span>
                      Estado: <strong>{resultado.estado_ejecucion}</strong>
                    </span>
                    <span className="tabular-nums">
                      Latencia: <strong>{resultado.latencia_ms} ms</strong>
                    </span>
                    <span className="tabular-nums">
                      Tokens: <strong>{resultado.tokens_consumidos}</strong>
                    </span>
                  </div>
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

          {/* Base de conocimiento RAG */}
          <div className="mt-5 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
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
