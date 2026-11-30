import AnimatedOrbsBackground from '../shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../shared/MargenVivoLogo';
import ThemeToggle from '../shared/ThemeToggle';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main
      id="contenido-principal"
      tabIndex={-1}
      className="relative min-h-screen bg-gradient-to-br from-[#081529] via-[#0F294A] to-[#1E3A8A] flex items-center justify-center p-4 overflow-hidden dark:from-slate-950 dark:via-slate-900 dark:to-blue-950"
    >
      <AnimatedOrbsBackground variant="dark" />
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-blue-900/30 p-8 dark:bg-slate-900 dark:border-slate-700">
        <div className="flex items-center gap-3 mb-6">
          <MargenVivoLogo size={38} showWordmark={false} />
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
        </div>
        {children}
        {footer && <div className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">{footer}</div>}
      </div>
    </main>
  );
}
