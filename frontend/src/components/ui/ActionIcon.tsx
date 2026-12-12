import { useState } from 'react'
import type { ReactElement } from 'react'

/* ── Botones de acción de las tablas (mismo diseño en todo el sistema) ──
   Solo el icono, sólido y transparente, con un hover sutil y tooltip.
   Colores con significado: azul = ver, verde = editar, ámbar = contraseña, turquesa = atender, rojo = eliminar. */

export type ActionIconVariant = 'ver' | 'editar' | 'eliminar' | 'clave' | 'atender'

type IconoAccion = (props: { size?: number }) => ReactElement

// Ojo: párpado superior en arco y pupila sólida.
const IconoVer: IconoAccion = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M2.5 13.5C4.6 9.4 8 7.2 12 7.2s7.4 2.2 9.5 6.3" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    <circle cx={12} cy={14.6} r={3.7} fill="currentColor" />
  </svg>
)

const IconoLapiz: IconoAccion = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
)

const IconoClave: IconoAccion = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M12.65 10A6 6 0 0 0 7 6a6 6 0 1 0 5.65 8H16v3h3v-3h2.5v-4H12.65zM7 14.25a2.25 2.25 0 1 1 0-4.5 2.25 2.25 0 0 1 0 4.5z" />
  </svg>
)

const IconoEliminar: IconoAccion = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M9 2.5h6l1 1.5h4.5v2.5h-17V4H8l1-1.5z" />
    <path fillRule="evenodd" d="M5 8h14l-1.05 12.2A2 2 0 0 1 15.96 22H8.04a2 2 0 0 1-1.99-1.8L5 8zm4.25 3v7.5h1.6V11h-1.6zm3.9 0v7.5h1.6V11h-1.6z" />
  </svg>
)

const IconoAtender: IconoAccion = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.7 7.7-5.5 5.5a1 1 0 0 1-1.4 0l-2.5-2.5 1.4-1.4 1.8 1.8 4.8-4.8 1.4 1.4z" />
  </svg>
)

// Strategy: cada acción tiene su propio color vivo para distinguirla de un vistazo.
const VARIANTES: Record<ActionIconVariant, { Icono: IconoAccion; color: string; hover: string }> = {
  ver: { Icono: IconoVer, color: 'text-[#2563EB]', hover: 'hover:text-[#1D4ED8] hover:bg-[#2563EB]/10' },
  editar: { Icono: IconoLapiz, color: 'text-[#16A34A]', hover: 'hover:text-[#15803D] hover:bg-[#16A34A]/10' },
  clave: { Icono: IconoClave, color: 'text-[#F59E0B]', hover: 'hover:text-[#D97706] hover:bg-[#F59E0B]/10' },
  atender: { Icono: IconoAtender, color: 'text-[#0D9488]', hover: 'hover:text-[#0F766E] hover:bg-[#0D9488]/10' },
  eliminar: { Icono: IconoEliminar, color: 'text-[#EF4444]', hover: 'hover:text-[#DC2626] hover:bg-[#EF4444]/10' },
}

interface ActionIconProps {
  icon: ActionIconVariant
  enabled: boolean
  onClick?: () => void
  tooltipActivo: string
  tooltipDeshabilitado: string
}

export default function ActionIcon({ icon, enabled, onClick, tooltipActivo, tooltipDeshabilitado }: ActionIconProps) {
  const [showTooltip, setShowTooltip] = useState(false)
  const { Icono, color, hover } = VARIANTES[icon]
  const texto = enabled ? tooltipActivo : tooltipDeshabilitado

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <button
        type="button"
        onClick={enabled ? onClick : undefined}
        aria-label={texto}
        disabled={!enabled}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-btn bg-transparent transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#304B78] ${color} ${
          enabled ? `${hover} cursor-pointer` : 'cursor-not-allowed opacity-40'
        }`}
      >
        <Icono size={18} />
      </button>
      {showTooltip && texto && (
        <div className="pointer-events-none absolute bottom-full right-0 z-50 mb-2 whitespace-nowrap rounded-md bg-[#0F172A] px-2 py-1 text-[11px] font-medium text-white animate-fade-in">
          {texto}
        </div>
      )}
    </div>
  )
}
