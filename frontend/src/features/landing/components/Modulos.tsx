import type { ReactNode } from 'react'
import {
  FolderKanban, Handshake, ClipboardCheck, BarChart3, ShieldCheck, Radio, ArrowRight,
} from 'lucide-react'

const FASES = [
  'Datos generales', 'Objetivos', 'Marco lógico', 'Actividades', 'Presupuesto', 'Participantes', 'Anexos',
]

function Tarjeta({ icono, titulo, children, className = '' }: { icono: ReactNode; titulo: string; children: ReactNode; className?: string }) {
  return (
    <article className={`flex flex-col rounded-card border border-line bg-white p-6 transition-colors hover:border-line-strong ${className}`}>
      <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-btn bg-bg-muted text-ink" aria-hidden="true">
        {icono}
      </span>
      <h3 className="text-base font-semibold text-ink">{titulo}</h3>
      <div className="mt-2 text-sm leading-relaxed text-ink-muted">{children}</div>
    </article>
  )
}

export default function Modulos() {
  return (
    <section id="modulos" className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-naranja">Módulos del sistema</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">
            Todo el proceso, en un mismo entorno
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            Cada módulo cubre una parte real del trabajo de vinculación y comparte usuarios, permisos y
            trazabilidad.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Proyectos — tarjeta ancha con las 7 fases */}
          <article className="flex flex-col rounded-card border border-line bg-white p-6 transition-colors hover:border-line-strong md:col-span-2">
            <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-btn bg-ink text-white" aria-hidden="true">
              <FolderKanban size={18} />
            </span>
            <h3 className="text-lg font-semibold text-ink">Proyectos</h3>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
              Formulación guiada en siete fases y flujo de revisión y aprobación por coordinación antes de
              pasar a ejecución.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Fases de la formulación">
              {FASES.map((fase, i) => (
                <li key={fase} className="inline-flex items-center gap-1.5 rounded-btn border border-line bg-bg-soft px-2.5 py-1 text-xs text-ink-texto">
                  <span className="font-mono text-[11px] font-semibold text-naranja">{i + 1}</span>
                  {fase}
                </li>
              ))}
            </ul>
          </article>

          <Tarjeta icono={<Handshake size={18} />} titulo="Convenios">
            Convenios marco y específicos con instituciones, con su vigencia, estado y renovación bajo control.
          </Tarjeta>

          <Tarjeta icono={<ClipboardCheck size={18} />} titulo="Seguimiento y evidencias">
            Avances por actividad con evidencias (fotografías, documentos o enlaces) y aprobación del docente
            responsable.
          </Tarjeta>

          <Tarjeta icono={<BarChart3 size={18} />} titulo="Reportes">
            Indicadores de avance y cumplimiento para coordinación y autoridades, con exportación.
          </Tarjeta>

          <Tarjeta icono={<ShieldCheck size={18} />} titulo="Auditoría y trazabilidad">
            Historial de cada acción con usuario, fecha y estado; su consulta queda restringida a administración.
          </Tarjeta>

          {/* Monitoreo IoT — destacada, superficie oscura */}
          <article className="flex flex-col justify-between rounded-card border border-ink/10 bg-ink p-6 text-white md:col-span-2 lg:col-span-3 lg:flex-row lg:items-center lg:gap-10">
            <div className="max-w-2xl">
              <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-btn bg-white/10 text-naranja" aria-hidden="true">
                <Radio size={18} />
              </span>
              <h3 className="text-lg font-semibold text-white">Monitoreo ambiental IoT</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Dispositivos ESP32 con sensores DHT11 y MQ-135 que envían temperatura, humedad y CO₂. El sistema
                guarda las lecturas y las muestra como último valor, resumen por hora y gráficos por variable.
              </p>
            </div>
            <a
              href="#monitoreo"
              className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-btn border border-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/50 lg:mt-0"
            >
              Ver cómo funciona
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </article>
        </div>
      </div>
    </section>
  )
}
