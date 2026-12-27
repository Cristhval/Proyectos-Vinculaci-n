import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'

/**
 * Botón «Actualizar» del encabezado de las vistas: ejecuta la recarga que recibe (lista,
 * totales…) sin tocar filtros ni página. Mientras carga, el icono gira y el botón se
 * desactiva; al terminar muestra el aviso indicado.
 */
export default function BotonActualizar({ onActualizar, mensaje = 'Información actualizada' }: { onActualizar: () => Promise<unknown>; mensaje?: string }) {
  const [cargando, setCargando] = useState(false)

  const actualizar = async () => {
    setCargando(true)
    try {
      await onActualizar()
      toast.success(mensaje)
    } finally {
      setCargando(false)
    }
  }

  return (
    <button
      type="button"
      onClick={actualizar}
      disabled={cargando}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-btn border border-ink/70 bg-white px-4 text-[13px] font-semibold text-ink transition-colors hover:bg-ink hover:text-white disabled:opacity-60"
    >
      <RefreshCw size={15} strokeWidth={2.2} className={cargando ? 'animate-spin' : ''} />
      Actualizar
    </button>
  )
}
