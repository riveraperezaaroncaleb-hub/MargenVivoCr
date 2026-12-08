import { Link } from 'react-router-dom';

/**
 * Renderiza un documento legal extenso con índice navegable.
 * secciones: [{ id, titulo, parrafos: string[], lista?: string[] }]
 */
export default function DocumentoLegal({ titulo, actualizado, introduccion, secciones }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <div className="card space-y-6 p-6 sm:p-8">
        <header className="space-y-3">
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{titulo}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Última actualización: {actualizado}</p>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{introduccion}</p>
        </header>

        <nav aria-label="Índice del documento" className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
          <h2 className="mb-2 text-sm font-semibold">Contenido</h2>
          <ol className="grid list-decimal gap-1 pl-5 text-sm sm:grid-cols-2">
            {secciones.map((seccion) => (
              <li key={seccion.id}>
                <a href={`#${seccion.id}`} className="text-[#0284C7] underline-offset-2 hover:underline dark:text-[#38BDF8]">
                  {seccion.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {secciones.map((seccion) => (
          <section key={seccion.id} id={seccion.id} className="scroll-mt-24 space-y-3">
            <h2 className="text-lg font-semibold">{seccion.titulo}</h2>
            {seccion.parrafos.map((parrafo) => (
              <p key={parrafo.slice(0, 40)} className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {parrafo}
              </p>
            ))}
            {seccion.lista && (
              <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {seccion.lista.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <footer className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Link to="/" className="btn btn-secondary">Volver al inicio</Link>
          <Link to="/terminos" className="text-sm text-[#0284C7] underline-offset-2 hover:underline dark:text-[#38BDF8]">
            Términos y Condiciones
          </Link>
          <Link to="/privacidad" className="text-sm text-[#0284C7] underline-offset-2 hover:underline dark:text-[#38BDF8]">
            Política de Privacidad
          </Link>
        </footer>
      </div>
    </article>
  );
}
