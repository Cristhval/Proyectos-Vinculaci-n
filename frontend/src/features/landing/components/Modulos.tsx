import type { LucideIcon } from 'lucide-react'
import {
  FolderKanban, Handshake, ClipboardCheck, BarChart3, ShieldCheck, Radio, ArrowRight,
} from 'lucide-react'
import Eyebrow from './Eyebrow'
import TarjetaLanding from './TarjetaLanding'

const FASES = [
  'Datos generales', 'Objetivos', 'Marco lógico', 'Actividades', 'Presupuesto', 'Participantes', 'Anexos',
]

const MODULOS: { icono: LucideIcon; titulo: string; desc: string }[] = [
  { icono: Handshake, titulo: 'Convenios', desc: 'Convenios marco y específicos con instituciones, con su vigencia, estado y renovación bajo control.' },
  { icono: ClipboardCheck, titulo: 'Seguimiento y evidencias', desc: 'Avances por actividad con evidencias (fotografías, documentos o enlaces) y aprobación del docente responsable.' },
  { icono: BarChart3, titulo: 'Reportes', desc: 'Indicadores de avance y cumplimiento para coordinación y autoridades, con exportación.' },
  { icono: ShieldCheck, titulo: 'Auditoría y trazabilidad', desc: 'Historial de cada acción con usuario, fecha y estado; su consulta queda restringida a administración.' },
]

export default function Modulos() {
  return (
    <section id="modulos" className="bg-bg-soft py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <Eyebrow>Módulos del sistema</Eyebrow>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Todo el proceso, en un mismo entorno
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            Cada módulo cubre una parte real del trabajo de vinculación y comparte usuarios, permisos y
            trazabilidad.
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-4">
          {/* Nivel 1 — Proyectos: módulo central, a todo el ancho, con las siete fases en secuencia. */}
          <TarjetaLanding className="p-6 md:p-8">
            <div className="flex items-start gap-4">
              <span className="tarjeta-landing__icono inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-ink text-white" aria-hidden="true">
                <FolderKanban size={20} />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-ink">Proyectos</h3>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-muted">
                  Formulación guiada y flujo de revisión y aprobación por coordinación antes de pasar a ejecución.
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <p className="text-sm font-medium text-ink">Formulación en siete fases</p>
              <ol className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Fases de la formulación de un proyecto">
                {FASES.map((fase, i) => (
                  <li key={fase} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line font-mono text-[11px] font-semibold text-naranja">
                      {i + 1}
                    </span>
                    <span className="text-sm text-ink-texto">{fase}</span>
                  </li>
                ))}
              </ol>
            </div>
          </TarjetaLanding>

          {/* Nivel 2 — Módulos de apoyo: grilla pareja. */}
          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODULOS.map(({ icono: Icono, titulo, desc }) => (
              <TarjetaLanding key={titulo} className="p-6">
                <span className="tarjeta-landing__icono mb-4 inline-flex h-9 w-9 items-center justify-center rounded-btn bg-bg-muted text-ink" aria-hidden="true">
                  <Icono size={18} />
                </span>
                <h3 className="text-base font-semibold text-ink">{titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{desc}</p>
              </TarjetaLanding>
            ))}
          </div>

          {/* Nivel 3 — Monitoreo IoT: banda destacada sobre superficie oscura. */}
          <article className="group/iot flex flex-col justify-between gap-6 rounded-card border border-ink/10 bg-ink p-6 text-white md:p-8 lg:flex-row lg:items-center lg:gap-10">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-white/10 text-naranja" aria-hidden="true">
                <Radio size={20} />
              </span>
              <div className="max-w-2xl">
                <h3 className="text-lg font-semibold text-white">Monitoreo ambiental IoT</h3>
                <p className="mt-1 text-sm leading-relaxed text-white/70">
                  Dispositivos ESP32 con sensores DHT11 y MQ-135 que envían temperatura, humedad y CO₂. El sistema
                  guarda las lecturas y las muestra como último valor, resumen por hora y gráficos por variable.
                </p>
              </div>
            </div>
            <a
              href="#monitoreo"
              className="inline-flex shrink-0 items-center gap-2 rounded-btn border border-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/50"
            >
              Ver cómo funciona
              <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-200 group-hover/iot:translate-x-1 motion-reduce:transform-none" />
            </a>
          </article>
        </div>
      </div>
    </section>
  )
}
