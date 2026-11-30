import Eyebrow from './Eyebrow'
import TarjetaLanding from './TarjetaLanding'

const ROLES = [
  ['Docentes', 'Formulan proyectos, coordinan actividades y registran avances e informes.'],
  ['Estudiantes', 'Participan en actividades y consultan las tareas asignadas en cada proyecto.'],
  ['Coordinación', 'Revisa propuestas, aprueba proyectos y supervisa su ejecución.'],
  ['Directivos', 'Consultan el estado general de la vinculación y sus reportes institucionales.'],
  ['Administración', 'Gestiona usuarios, permisos, catálogos y la trazabilidad del sistema.'],
]

export default function Roles() {
  return (
    <section id="roles" className="bg-white py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <Eyebrow>Para quién es</Eyebrow>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Cada rol tiene una vista clara del proceso
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            El acceso y las acciones disponibles se organizan según la responsabilidad de cada usuario.
          </p>
        </div>

        <div className="mt-8 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ROLES.map(([rol, desc]) => (
            <TarjetaLanding key={rol} className="p-5">
              <h3 className="text-base font-semibold text-ink">{rol}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{desc}</p>
            </TarjetaLanding>
          ))}
        </div>
      </div>
    </section>
  )
}
