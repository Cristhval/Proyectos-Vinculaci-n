import { useEffect, useRef, useState } from 'react'
import { Ellipsis, KeyRound, Pencil, Trash2 } from 'lucide-react'
import type { Dispositivo } from '@/types/iot'

interface Props {
  dispositivo: Dispositivo
  onEditar: () => void
  onRegenerarToken: () => void
  onDarDeBaja: () => void
}

export default function MenuAccionesDispositivo({
  dispositivo, onEditar, onRegenerarToken, onDarDeBaja,
}: Props) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    menu.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const cerrarFuera = (evento: MouseEvent) => {
      if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false)
    }
    const cerrarEsc = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setAbierto(false)
        boton.current?.focus()
      }
    }
    document.addEventListener('mousedown', cerrarFuera)
    document.addEventListener('keydown', cerrarEsc)
    return () => {
      document.removeEventListener('mousedown', cerrarFuera)
      document.removeEventListener('keydown', cerrarEsc)
    }
  }, [abierto])

  const accion = (callback: () => void) => {
    setAbierto(false)
    callback()
  }

  return (
    <div ref={contenedor} className="relative inline-flex" onClick={(evento) => evento.stopPropagation()}>
      <button
        ref={boton}
        type="button"
        aria-label={`Acciones de ${dispositivo.nombre}`}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((valor) => !valor)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-btn text-ink-muted transition-colors hover:bg-bg-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>
      {abierto && (
        <div
          ref={menu}
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 min-w-48 rounded-btn border border-line bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            role="menuitem"
            disabled={!dispositivo.activo}
            onClick={() => accion(onEditar)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Pencil size={14} aria-hidden="true" /> Editar
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!dispositivo.activo}
            onClick={() => accion(onRegenerarToken)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-ink transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <KeyRound size={14} aria-hidden="true" /> Regenerar token
          </button>
          <div className="my-1 border-t border-line" role="separator" />
          <button
            type="button"
            role="menuitem"
            disabled={!dispositivo.activo}
            onClick={() => accion(onDarDeBaja)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-status-error transition-colors hover:bg-bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 size={14} aria-hidden="true" /> Dar de baja
          </button>
        </div>
      )}
    </div>
  )
}
