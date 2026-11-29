import { useEffect, useRef } from 'react'

/**
 * Ejecuta `accion` cada `intervaloMs` solo mientras la pestaña del navegador está visible
 * (mismo patrón que la pestaña Dispositivos): al ocultarse se pausa y al volver se refresca.
 * No dispara en el montaje: el componente hace la primera carga por su cuenta.
 */
export function usePollingVisible(accion: () => void, intervaloMs: number, activo = true) {
  const ref = useRef(accion)
  ref.current = accion

  useEffect(() => {
    if (!activo) return
    const tick = () => {
      if (document.visibilityState === 'visible') ref.current()
    }
    const intervalo = setInterval(tick, intervaloMs)
    // Al volver a la pestaña, refresca de inmediato sin esperar el siguiente ciclo.
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervaloMs, activo])
}
