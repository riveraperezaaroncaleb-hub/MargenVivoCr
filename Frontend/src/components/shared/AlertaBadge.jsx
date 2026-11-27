import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

const SEVERIDAD_STYLES = {
  CRITICA: 'bg-rose-100 text-rose-800 border-rose-200',
  ALTA: 'bg-rose-100 text-rose-800 border-rose-200',
  MEDIA: 'bg-amber-100 text-amber-800 border-amber-200',
  BAJA: 'bg-sky-100 text-sky-800 border-sky-200',
};

const TIPO_LABELS = {
  MARGEN_BAJO: 'Margen Bajo',
  MARGEN: 'Margen Bajo',
  RUNWAY_BAJO: 'Runway Bajo',
  RUNWAY: 'Runway Bajo',
  FUGA: 'Fuga de Gasto',
};

export default function AlertaBadge({ tipo, severidad, estado }) {
  const sevStyle = SEVERIDAD_STYLES[severidad] || 'bg-slate-100 text-slate-700 border-slate-200';
  const Icon = estado === 'RESUELTA' ? CheckCircle2 : severidad === 'ALTA' || severidad === 'CRITICA' ? ShieldAlert : AlertTriangle;

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${sevStyle}`}>
        <Icon className="w-3 h-3" />
        {severidad}
      </span>
      {tipo && (
        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
          {TIPO_LABELS[tipo] || tipo}
        </span>
      )}
    </div>
  );
}
