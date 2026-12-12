import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* ── Formulario minimalista (mismo diseño en todos los modales del sistema) ──
   Campos con fondo gris suave e icono a la izquierda; al enfocar, borde naranja. */

/** Título de sección del formulario, con una pequeña barra naranja. */
export function SeccionForm({ children }: { children: ReactNode }) {
  return (
    <h4 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink">
      <span className="h-3.5 w-1 rounded-full bg-naranja" aria-hidden="true" />
      {children}
    </h4>
  )
}

/**
 * Campo con etiqueta, icono opcional a la izquierda y mensaje de error debajo.
 * Para un <select>, indicar `select` para mostrar la flecha. Para un <textarea>, omitir el icono.
 */
export function CampoForm({ label, requerido = false, error, ayuda, icono: Icono, select = false, children }: {
  label: string
  requerido?: boolean
  error?: string
  /** Texto de ayuda gris bajo el campo (se oculta si hay error). */
  ayuda?: string
  icono?: LucideIcon
  select?: boolean
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-xs font-medium text-ink">
        {label}{requerido && <span className="ml-0.5 text-naranja">*</span>}
      </label>
      <div className="relative">
        {Icono && <Icono size={15} strokeWidth={1.9} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-light" />}
        {children}
        {select && <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-light" />}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-status-error animate-fade-in">{error}</p>
      ) : (
        ayuda && <p className="mt-1 text-xs text-ink-muted">{ayuda}</p>
      )}
    </div>
  )
}

/**
 * Clases del control (input, select o textarea).
 * @param error  si hay texto, el campo se marca en rojo.
 * @param opciones.select    deja espacio para la flecha del select.
 * @param opciones.sinIcono  sin espacio a la izquierda (campos sin icono, textarea).
 * @param opciones.area      textarea: alto automático en lugar de 40 px.
 */
export function inputForm(error?: string, opciones: { select?: boolean; sinIcono?: boolean; area?: boolean } | boolean = {}) {
  const o = typeof opciones === 'boolean' ? { select: opciones } : opciones
  return `w-full ${o.area ? 'min-h-[88px] py-2.5' : 'h-10'} ${o.sinIcono || o.area ? 'pl-3' : 'pl-9'} ${o.select ? 'pr-9 appearance-none cursor-pointer' : 'pr-3'} rounded-btn border text-sm text-ink placeholder:text-ink-light transition-all disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:bg-white focus:ring-[3px] ${
    error
      ? 'border-status-error bg-white focus:ring-status-error/15'
      : 'border-transparent bg-[#F3F6FA] hover:bg-[#EEF1F5] focus:border-naranja focus:ring-naranja/15'
  }`
}

/** Clases de los botones del pie de los modales. */
export const BOTON_CANCELAR = 'h-10 px-4 text-sm font-medium rounded-btn text-ink-muted hover:text-ink hover:bg-[#EEF1F5] transition-colors'
export const BOTON_PRINCIPAL =
  'inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold rounded-btn text-white bg-naranja hover:bg-naranja-hover shadow-sm shadow-naranja/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors'
