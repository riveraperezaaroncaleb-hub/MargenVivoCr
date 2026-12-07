import { Languages } from 'lucide-react';
import { useLanguage } from '../../context/useLanguage';

export default function LanguageToggle({ className = '' }) {
  const { lang, toggleLang } = useLanguage();
  const nextLanguage = lang === 'es' ? 'inglés' : 'español';

  return (
    <button
      type="button"
      onClick={toggleLang}
      data-no-translate
      aria-label={`Cambiar idioma a ${nextLanguage}`}
      title={`Cambiar idioma a ${nextLanguage}`}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${className}`}
    >
      <Languages className="w-4 h-4" aria-hidden="true" />
      <span className="hidden sm:inline">{lang === 'es' ? 'EN' : 'ES'}</span>
    </button>
  );
}
