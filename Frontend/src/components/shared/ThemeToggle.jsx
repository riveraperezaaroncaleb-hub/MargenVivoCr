import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggleTheme}
      aria-label="Modo oscuro"
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-slate-600/70 bg-slate-800/90 p-0.5 transition-colors hover:border-[#10B981]/60 focus-visible:outline-2 focus-visible:outline-[#10B981] ${className}`}
    >
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full shadow-sm transition-transform duration-200 ${
          isDark
            ? 'translate-x-5 bg-[#059669] text-white'
            : 'translate-x-0 bg-[#F8FAFC] text-[#0F172A]'
        }`}
      >
        {isDark ? <Moon className="h-3 w-3" aria-hidden="true" /> : <Sun className="h-3 w-3" aria-hidden="true" />}
      </span>
    </button>
  );
}
