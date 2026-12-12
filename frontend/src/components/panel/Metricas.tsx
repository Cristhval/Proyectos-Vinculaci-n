import type { ComponentType, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

/** Contenedor de las tarjetas de resumen: cuatro tarjetas separadas con aire entre ellas. */
export const claseResumen = 'grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4'

export function ResumenMetricas({ children }: { children: ReactNode }) {
  return <section className={claseResumen}>{children}</section>
}

/** Cualquier icono de línea: los de lucide-react o los SVG propios del sistema. */
export type IconoMetrica = ComponentType<{ size?: number; strokeWidth?: number }>

interface Props {
  label: string
  value: number | null | undefined
  icon?: IconoMetrica
  /** Compatibilidad con las páginas existentes: 'rose' o 'red' marcan una métrica que pide atención. */
  accent?: string
  loading?: boolean
  /** Si se indica, la tarjeta completa lleva a esa pantalla. */
  to?: string
  /** Contenido opcional a la derecha (por ejemplo, el indicador de tendencia). */
  extra?: ReactNode
}

/**
 * Tarjeta de resumen del panel (mismo diseño en todo el sistema): icono de contorno grande
 * a la izquierda, número protagonista y descripción debajo. Si la métrica pide atención,
 * se marca con un punto naranja junto a la descripción.
 */
export function Metrica({ label, value, icon: Icon, accent, loading, to, extra }: Props) {
  const atencion = (accent === 'rose' || accent === 'red') && (value ?? 0) > 0

  const contenido = (
    <>
      {Icon && (
        <span className="shrink-0 text-ink/80">
          <Icon size={36} strokeWidth={1.5} />
        </span>
      )}
      <div className="min-w-0">
        {loading ? (
          <span className="block h-7 w-10 animate-pulse rounded bg-[#F1F3F7]" />
        ) : (
          <p className="text-2xl font-bold leading-7 text-ink tabular-nums">
            {value == null ? '—' : value.toLocaleString('es-EC')}
          </p>
        )}
        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
          <span className="truncate">{label}</span>
          {atencion && !loading && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-naranja" title="Requiere atención" aria-label="Requiere atención" />
          )}
        </p>
      </div>
      {extra && <div className="ml-auto shrink-0">{extra}</div>}
      {to && !extra && (
        <ChevronRight size={16} className="ml-auto shrink-0 self-start text-ink-light transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
      )}
    </>
  )

  const clase =
    'group flex items-center gap-4 rounded-xl border border-[#EDF0F5] bg-white px-5 py-5 shadow-[0_1px_3px_rgba(20,33,58,0.06)]'
  return to ? (
    <Link
      to={to}
      className={`${clase} transition-shadow hover:shadow-[0_4px_14px_-4px_rgba(20,33,58,0.14)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naranja`}
    >
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  )
}
