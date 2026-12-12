import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

/**
 * Botón pequeño para copiar un dato (correo, cédula, código, RUC…) al portapapeles.
 * Al copiar, el icono cambia a un visto verde durante unos segundos para confirmar la acción.
 */
export default function BotonCopiar({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    if (!copiado) return
    const t = setTimeout(() => setCopiado(false), 1800)
    return () => clearTimeout(t)
  }, [copiado])

  const copiar = async (e: React.MouseEvent) => {
    // Evita que el clic abra la fila o el enlace que contiene al botón.
    e.stopPropagation()
    e.preventDefault()
    try {
      await navigator.clipboard.writeText(valor)
      setCopiado(true)
    } catch {
      toast.error(`No se pudo copiar ${etiqueta}`)
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      title={copiado ? 'Copiado' : `Copiar ${etiqueta}`}
      aria-label={copiado ? 'Copiado' : `Copiar ${etiqueta}`}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${copiado ? 'text-emerald-600' : 'text-ink-light hover:bg-[#EEF1F5] hover:text-ink'}`}
    >
      {copiado ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
      )}
    </button>
  )
}
