import type { ComponentType, ReactNode } from 'react'

/** Icono de línea pequeño (lucide-react u otro SVG que acepte size y strokeWidth). */
export type IconoPildora = ComponentType<{ size?: number; strokeWidth?: number }>

interface PildoraProps {
  /** Icono pequeño a la izquierda del texto. */
  icono?: IconoPildora
  /**
   * Ancho fijo (clase de Tailwind, p. ej. "w-[108px]") para que todas las píldoras de una
   * misma columna midan lo mismo. Si se omite, la píldora se ajusta al contenido.
   */
  ancho?: string
  /** Texto completo al pasar el mouse (útil si el contenido se corta). */
  titulo?: string
  children: ReactNode
}

/**
 * Píldora gris minimalista para las celdas de las tablas (rol, tipo, fechas, códigos).
 * Mismo diseño en todo el sistema: fondo gris suave, texto azul marino de 11 px.
 */
export default function Pildora({ icono: Icono, ancho, titulo, children }: PildoraProps) {
  return (
    <span
      title={titulo}
      className={`inline-flex h-5 max-w-full items-center justify-center gap-1 whitespace-nowrap rounded-full bg-[#EEF1F5] px-2 text-[11px] font-medium text-ink ${ancho ?? ''}`}
    >
      {Icono && (
        <span className="shrink-0 text-ink/70">
          <Icono size={10} strokeWidth={2} />
        </span>
      )}
      <span className="truncate">{children}</span>
    </span>
  )
}
