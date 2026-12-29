import Eyebrow from './Eyebrow'
import TarjetaLanding from './TarjetaLanding'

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
    <section id="proceso" className="bg-white py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <Eyebrow>Cómo funciona</Eyebrow>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Un proceso claro, de principio a fin
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            Cada proyecto de vinculación avanza por seis etapas controladas, con responsables y
            evidencias registradas en cada una.
          </p>
        </div>

        <ol className="mt-8 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PASOS.map((paso, i) => {
            const finDeFila = (i + 1) % 3 === 0
            const ultimo = i === PASOS.length - 1
            return (
              <li key={paso.title} className="group/step relative">
                <TarjetaLanding className="p-6">
                  <div className="flex items-center gap-3">
                    <span
                      className="tarjeta-landing__num inline-flex h-8 w-8 items-center justify-center rounded-btn border border-line font-mono text-sm font-semibold text-naranja"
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
                </TarjetaLanding>
                {/* Conector hacia el siguiente paso de la misma fila (solo escritorio). */}
                {!finDeFila && !ultimo && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 top-10 hidden h-px w-4 translate-x-full bg-line transition-colors duration-200 group-hover/step:bg-naranja lg:block"
                  />
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
