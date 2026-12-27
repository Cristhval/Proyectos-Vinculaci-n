import type { ElementType, ReactNode } from 'react'
import './TarjetaLanding.css'

type Props = {
  children: ReactNode
  className?: string
  /** Etiqueta del contenedor (article por defecto; li dentro de listas/ol). */
  as?: ElementType
}

/** Tarjeta interactiva compartida por las secciones de la landing. */
export default function TarjetaLanding({ children, className = '', as: Tag = 'article' }: Props) {
  return <Tag className={`tarjeta-landing ${className}`}>{children}</Tag>
}
