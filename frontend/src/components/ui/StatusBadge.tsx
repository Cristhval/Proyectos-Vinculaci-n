import InsigniaEstado from '@/components/ui/InsigniaEstado'
import { ESTADO_PROYECTO_LABELS } from '@/lib/constants'
import { TONOS_ESTADO, TONO_ESTADO_PROYECTO, estiloDe } from '@/lib/estados'

interface StatusBadgeProps {
  estado: string
  texto?: string
}

interface StatusStyle {
  bg: string
  text: string
  dot: string
  pulse: boolean
  pulseColor?: string
}

/** Estilos derivados de la paleta única (lib/estados.ts); el punto late en los estados activos. */
const ACTIVOS = new Set<string>() // sin animación: el color del punto basta
const STATUS_STYLES: Record<string, StatusStyle> = Object.fromEntries(
  Object.keys(TONO_ESTADO_PROYECTO).map((k) => {
    const t = estiloDe(TONO_ESTADO_PROYECTO, k)
    return [k, { bg: t.fondo, text: t.texto, dot: t.punto, pulse: ACTIVOS.has(k), pulseColor: ACTIVOS.has(k) ? t.punto : undefined }]
  }),
)

const FALLBACK: StatusStyle = {
  bg: TONOS_ESTADO.neutro.fondo,
  text: TONOS_ESTADO.neutro.texto,
  dot: TONOS_ESTADO.neutro.punto,
  pulse: false,
}

export default function StatusBadge({ estado, texto }: StatusBadgeProps) {
  const style: StatusStyle = STATUS_STYLES[estado] ?? FALLBACK
  const label = texto || ESTADO_PROYECTO_LABELS[estado] || estado
  return <InsigniaEstado fondo={style.bg} texto={style.text} etiqueta={label} />
}
