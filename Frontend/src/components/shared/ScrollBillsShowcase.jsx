const BILLETES_AHORRO = [
  {
    numero: '01',
    titulo: 'AHORRA EN COMPRAS',
    subtitulo: 'CPP + Tipo de Cambio BCCR en vivo',
    descripcion:
      'Calculamos tu Costo Promedio Ponderado automático en CRC y USD con el tipo de cambio oficial del BCCR para que nunca compres caro ni vendas bajo costo.',
    ahorro: 'Hasta 12% menos sobrecosto',
    cardClass: 'bg-[#111827] border-[#10B981]/50 text-[#F8FAFC]',
    badgeClass: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40',
    titleClass: 'text-[#10B981]',
    shadowColor: '#10B981',
  },
  {
    numero: '02',
    titulo: 'FRENA FUGAS',
    subtitulo: 'Control de gastos y descuentos',
    descripcion:
      'Detectamos desviaciones frente al presupuesto mensual, compras duplicadas y descuentos comerciales que erosionan tu flujo de caja antes de cerrar el mes.',
    ahorro: 'Alertas tempranas en tiempo real',
    cardClass: 'bg-[#1E293B] border-[#38BDF8]/50 text-[#F8FAFC]',
    badgeClass: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40',
    titleClass: 'text-[#38BDF8]',
    shadowColor: '#38BDF8',
  },
  {
    numero: '03',
    titulo: 'CERO MERMA',
    subtitulo: 'Cobertura de stock (Runway < 7 días)',
    descripcion:
      'Anticipa cuándo se agotará cada producto o insumo para evitar compras de emergencia a mayor precio, inventario detenido y pérdidas por vencimiento.',
    ahorro: 'Reposición planificada',
    cardClass: 'bg-[#111827] border-[#F59E0B]/50 text-[#F8FAFC]',
    badgeClass: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
    titleClass: 'text-[#F59E0B]',
    shadowColor: '#F59E0B',
  },
  {
    numero: '04',
    titulo: 'CRECE CON IA',
    subtitulo: '8 Agentes + Cumplimiento Ley 8968',
    descripcion:
      'Analiza facturas, márgenes por código CABYS y políticas internas con RAG autorizado por rol, manteniendo cada registro auditado y protegido.',
    ahorro: 'Decisiones rentables al instante',
    cardClass: 'bg-[#090E1A] border-[#10B981]/60 text-[#F8FAFC]',
    badgeClass: 'bg-[#10B981] text-[#090E1A] border-[#10B981]',
    titleClass: 'text-[#F8FAFC]',
    shadowColor: '#10B981',
  },
];

export default function ScrollBillsShowcase() {
  return (
    <section
      id="ahorro-scroll"
      aria-label="Cómo MargenVivo te ayuda a ahorrar al hacer scroll"
      className="relative bg-[#090E1A] py-20 px-5 sm:px-8 border-y border-slate-800"
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-12 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#10B981]">
            Desliza con la rueda del mouse
          </span>
          <h2 className="mt-4 text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
            Cada billete que proteges se queda en tu empresa
          </h2>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Baja con el scroll para recorrer las 4 formas en que MargenVivo optimiza tu ahorro.
          </p>
        </div>

        <div className="space-y-8 pb-8">
          {BILLETES_AHORRO.map((item, idx) => (
            <article
              key={item.numero}
              className={`sticky rounded-2xl border-2 p-7 sm:p-10 transition-transform duration-300 ${item.cardClass}`}
              style={{
                top: `${88 + idx * 18}px`,
                boxShadow: `6px 6px 0px ${item.shadowColor}`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${item.badgeClass}`}
                >
                  <span>$100 · PILAR {item.numero}</span>
                </span>
                <span className="text-xs font-semibold text-[#94A3B8]">{item.ahorro}</span>
              </div>

              <h3 className={`mt-5 text-3xl sm:text-5xl font-black tracking-tight uppercase ${item.titleClass}`}>
                {item.titulo}
              </h3>
              <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">{item.subtitulo}</p>
              <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[#94A3B8]">
                {item.descripcion}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
