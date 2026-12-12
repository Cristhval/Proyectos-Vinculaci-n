import { clsx } from 'clsx'

interface EstadoBadgeProps {
  estado: string
  texto?: string
}

interface EstadoStyle {
  bg: string
  text: string
  pulse: boolean
  pulseColor?: string
  label: string
}

/** Estado de cuentas (Usuarios / Instituciones): se mantiene con sus colores propios a pedido del usuario. */
const ESTADO_STYLES: Record<string, EstadoStyle> = {
  ACTIVO: { bg: 'bg-emerald-50', text: 'text-emerald-700', pulse: true, pulseColor: 'bg-emerald-600', label: 'Activo' },
  INACTIVO: { bg: 'bg-bg-muted', text: 'text-ink-muted', pulse: false, label: 'Inactivo' },
  RETIRADO: { bg: 'bg-red-50', text: 'text-red-700', pulse: false, label: 'Retirado' },
}

const FALLBACK: EstadoStyle = { bg: 'bg-bg-muted', text: 'text-ink-muted', pulse: false, label: '' }

export default function EstadoBadge({ estado, texto }: EstadoBadgeProps) {
  const style: EstadoStyle = ESTADO_STYLES[estado] ?? FALLBACK
  const label = texto || style.label || estado

  return (
    <span
      className={clsx(
        'inline-flex w-[76px] items-center justify-center gap-1.5 px-2 py-0.5 text-[10px] font-semibold rounded-md whitespace-nowrap',
        style.bg,
        style.text,
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        {style.pulse && style.pulseColor && (
          <span
            className={clsx(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              style.pulseColor,
            )}
          />
        )}
        <span
          className={clsx(
            'relative inline-flex rounded-full h-2 w-2',
            style.pulse ? style.pulseColor : 'bg-current opacity-40',
          )}
        />
      </span>
      {label}
    </span>
  )
}
