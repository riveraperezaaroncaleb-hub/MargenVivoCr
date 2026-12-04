import AnimatedOrbsBackground from '../shared/AnimatedOrbsBackground';
import MargenVivoLogo from '../shared/MargenVivoLogo';
import ThemeToggle from '../shared/ThemeToggle';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main
      id="contenido-principal"
      tabIndex={-1}
      className="relative min-h-screen bg-gradient-to-br from-[#090E1A] via-[#111827] to-[#1E293B] flex items-center justify-center p-4 overflow-hidden"
    >
      <AnimatedOrbsBackground variant="dark" />
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-8 dark:bg-[#111827] dark:border-slate-800">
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
