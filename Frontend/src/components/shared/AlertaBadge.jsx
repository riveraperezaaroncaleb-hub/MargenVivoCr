import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

const SEVERIDAD_STYLES = {
  CRITICA: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800',
  ALTA: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800',
  MEDIA: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800',
  BAJA: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-800',
};

const TIPO_LABELS = {
  MARGEN_BAJO: 'Margen Bajo',
  MARGEN: 'Margen Bajo',
  RUNWAY_BAJO: 'Runway Bajo',
  RUNWAY: 'Runway Bajo',
  FUGA: 'Fuga de Gasto',
};

export default function AlertaBadge({ tipo, severidad, estado }) {
  const sevStyle = SEVERIDAD_STYLES[severidad] || 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
  const Icon = estado === 'RESUELTA' ? CheckCircle2 : severidad === 'ALTA' || severidad === 'CRITICA' ? ShieldAlert : AlertTriangle;

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${sevStyle}`}>
        <Icon className="w-3 h-3" aria-hidden="true" />
        {severidad}
      </span>
      {tipo && (
        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {TIPO_LABELS[tipo] || tipo}
        </span>
      )}
    </div>
  );
}
