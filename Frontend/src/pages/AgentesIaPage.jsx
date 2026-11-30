import { useEffect, useState } from 'react';
import { Bot, Play, ShieldAlert } from 'lucide-react';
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

  useEffect(() => {
    axiosClient
      .get('/agentes-ia')
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : [];
        setAgentes(lista);
        if (lista.length > 0) setSeleccionado(lista[0]);
      })
      .catch(() => toast.error('No se pudo cargar el catálogo de agentes IA'));
  }, []);

  const rolActual = user?.rol || 'Cliente';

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
    if (!seleccionado) return;
    setEjecutando(true);
    setResultado(null);
    try {
      const { data } = await axiosClient.post(`/agentes-ia/${seleccionado.numero}/ejecutar`, {
        contexto: buildContexto(seleccionado),
      });
      setResultado(data);
      toast.success(`${seleccionado.codigo} ejecutado (${data.estado_ejecucion})`);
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
          <h1 className="text-2xl font-bold text-blue-950 flex items-center gap-2">
            <Bot className="w-6 h-6 text-blue-700" />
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
            const activo = seleccionado?.numero === ag.numero;
            return (
              <button
                key={ag.numero}
                type="button"
                onClick={() => {
                  setSeleccionado(ag);
                  setResultado(null);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  activo
                    ? 'bg-blue-50 border-blue-600 shadow-2xs'
                    : 'bg-white border-blue-100 hover:bg-blue-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F294A] text-white">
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
          {seleccionado && (
            <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-2xs">
              <div className="bg-[#0F294A] text-white px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-bold">
                  {seleccionado.codigo} — {seleccionado.nombre}
                </span>
                <span className="text-xs text-blue-200">
                  Roles: {seleccionado.roles_permitidos?.join(', ')}
                </span>
              </div>

              <form onSubmit={handleEjecutar} className="p-5 space-y-4">
                <div className="text-xs bg-blue-50 border border-blue-100 text-blue-900 rounded-lg p-3 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Privacidad Ley 8968:</strong> {seleccionado.proteccion_datos}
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={ejecutando}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  {ejecutando ? 'Ejecutando agente...' : `Ejecutar ${seleccionado.codigo}`}
                </button>
              </form>

              {resultado && (
                <div className="border-t border-blue-100 p-5 bg-slate-50 space-y-3">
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
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
