/* Seis etapas en secuencia: el número comunica el orden; el naranja es el único acento. */
const PASOS = [
  {
    title: 'Formulación',
    desc: 'El docente presenta la propuesta con objetivos, alcance y presupuesto estimado.',
    quien: 'Docente',
  },
  {
    title: 'Revisión',
    desc: 'Coordinación académica revisa la propuesta y solicita ajustes cuando corresponde.',
    quien: 'Coordinación',
  },
  {
    title: 'Aprobación',
    desc: 'La propuesta validada queda autorizada para iniciar sus actividades.',
    quien: 'Coordinación',
  },
  {
    title: 'Ejecución',
    desc: 'Registro de avances y evidencias documentales durante el desarrollo del proyecto.',
    quien: 'Docentes y estudiantes',
  },
  {
    title: 'Informes',
    desc: 'Los responsables documentan el avance y presentan los informes del proyecto.',
    quien: 'Docente',
  },
  {
    title: 'Cierre',
    desc: 'Informe final, indicadores de cumplimiento y archivo institucional del proyecto.',
    quien: 'Coordinación',
  },
]

export default function Pillars() {
  return (
    <section id="proceso" className="bg-bg-soft py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-naranja">Cómo funciona</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Un proceso claro, de principio a fin
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            Cada proyecto de vinculación avanza por seis etapas controladas, con responsables y
            evidencias registradas en cada una.
          </p>
        </div>

        <ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PASOS.map((paso, i) => (
            <li key={paso.title}>
              <article className="flex h-full flex-col rounded-card border border-line bg-white p-6 transition-colors hover:border-line-strong">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-btn border border-line font-mono text-sm font-semibold text-naranja"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-base font-semibold text-ink">{paso.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{paso.desc}</p>
                <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
                  Responsable: <span className="font-medium text-ink">{paso.quien}</span>
                </p>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
