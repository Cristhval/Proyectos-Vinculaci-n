import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  FolderKanban, Handshake, ClipboardCheck, BarChart3, ShieldCheck, Radio, ChevronRight, ArrowRight,
} from 'lucide-react'
import Eyebrow from './Eyebrow'

const FASES = [
  'Datos generales', 'Objetivos', 'Marco lógico', 'Actividades', 'Presupuesto', 'Participantes', 'Anexos',
]

const MODULOS: { icono: LucideIcon; titulo: string; desc: string }[] = [
  { icono: Handshake, titulo: 'Convenios', desc: 'Vigencia, estado y renovación de convenios institucionales.' },
  { icono: ClipboardCheck, titulo: 'Seguimiento y evidencias', desc: 'Avances por actividad con evidencias y aprobación del docente.' },
  { icono: BarChart3, titulo: 'Reportes', desc: 'Indicadores de avance y cumplimiento, con exportación.' },
  { icono: ShieldCheck, titulo: 'Auditoría y trazabilidad', desc: 'Historial de cada acción con usuario, fecha y estado.' },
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
            Cada módulo cubre una parte del trabajo de vinculación y comparte usuarios, permisos y trazabilidad.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {/* Módulo principal — Proyectos */}
          <div className="overflow-hidden rounded-card border border-line bg-white lg:col-span-2">
            <Link
              to="/login"
              aria-label="Proyectos — acceder al sistema"
              className="group flex items-center justify-between gap-4 p-5 transition-colors hover:bg-bg-soft focus-visible:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-naranja/40 md:p-6"
            >
              <div className="flex items-start gap-4">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-ink text-white" aria-hidden="true">
                  <FolderKanban size={18} />
                </span>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-semibold text-ink">Proyectos</h3>
                    <span className="rounded-full bg-naranja/10 px-2 py-0.5 text-[11px] font-semibold text-naranja">Módulo principal</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                    Formulación, revisión y gestión de los proyectos de vinculación.
                  </p>
                </div>
              </div>
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-light transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transform-none" />
            </Link>

            <div className="border-t border-line px-5 py-4 md:px-6">
              <p className="text-sm font-medium text-ink">Formulación en siete fases</p>
              <ol className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-4" aria-label="Fases de la formulación de un proyecto">
                {FASES.map((fase, i) => (
                  <li key={fase} className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-naranja tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    <span className="text-sm text-ink-texto">{fase}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Monitoreo ambiental IoT — destacado sobre superficie oscura */}
          <article className="group/iot flex flex-col justify-between gap-5 rounded-card border border-ink/10 bg-ink p-5 text-white md:p-6">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-btn bg-white/10 text-naranja" aria-hidden="true">
                <Radio size={18} />
              </span>
              <h3 className="mt-4 text-base font-semibold text-white">Monitoreo ambiental IoT</h3>
              <p className="mt-1 text-sm leading-relaxed text-white/70">
                ESP32 con DHT11 y MQ-135: temperatura, humedad y CO₂, con resumen por hora y alertas por umbrales.
              </p>
            </div>
            <a
              href="#monitoreo"
              className="inline-flex items-center gap-2 self-start rounded-btn border border-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naranja/50"
            >
              Ver cómo funciona
              <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-200 group-hover/iot:translate-x-1 motion-reduce:transform-none" />
            </a>
          </article>
        </div>

        {/* Módulos secundarios — directorio administrativo */}
        <div className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
          {MODULOS.map(({ icono: Icono, titulo, desc }) => (
            <Link
              key={titulo}
              to="/login"
              aria-label={`${titulo} — acceder al sistema`}
              className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-bg-soft focus-visible:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-naranja/40 md:px-6"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-btn bg-bg-muted text-ink" aria-hidden="true">
                <Icono size={16} />
              </span>
              <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                <h3 className="text-sm font-semibold text-ink sm:w-56 sm:shrink-0">{titulo}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{desc}</p>
              </div>
              <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-ink-light transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transform-none" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
