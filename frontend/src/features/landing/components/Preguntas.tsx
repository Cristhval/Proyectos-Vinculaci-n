import { Link } from 'react-router-dom'

const PREGUNTAS = [
  ['¿Quién puede usar el sistema?', 'Docentes, estudiantes, coordinación, directivos y personal de administración, según el rol asignado.'],
  ['¿Cómo se solicita el acceso?', 'Puedes solicitarlo desde el formulario de registro. La habilitación depende de la validación institucional correspondiente.'],
  ['¿Qué se puede registrar en un proyecto?', 'La formulación, sus actividades, participantes, presupuesto, evidencias, avances, informes y cierre.'],
  ['¿El sistema incluye monitoreo ambiental?', 'Sí. El módulo IoT muestra lecturas de temperatura, humedad y CO₂ asociadas al seguimiento de un proyecto.'],
  ['¿Dónde se consultan los reportes?', 'Los usuarios con permisos de consulta pueden revisar los reportes desde el módulo correspondiente.'],
]

export default function Preguntas() {
  return (
    <section id="preguntas" className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-naranja">Preguntas frecuentes</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">Información para empezar</h2>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {PREGUNTAS.map(([pregunta, respuesta]) => (
              <details key={pregunta} className="group py-5">
                <summary className="cursor-pointer list-none pr-8 text-base font-semibold text-ink marker:hidden">{pregunta}</summary>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">{respuesta}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto mt-20 max-w-6xl px-6">
        <div className="flex flex-col gap-6 rounded-card bg-ink p-8 text-white md:flex-row md:items-center md:justify-between md:p-10">
          <div><h2 className="text-2xl font-bold">¿Listo para gestionar la vinculación?</h2><p className="mt-2 text-sm text-white/70">Accede con tu cuenta institucional o solicita habilitación.</p></div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/login" className="inline-flex justify-center rounded-btn bg-naranja px-5 py-2.5 text-sm font-semibold text-white hover:bg-naranja-hover">Acceder</Link>
            <Link to="/registro" className="inline-flex justify-center rounded-btn border border-white/25 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Solicitar acceso</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
