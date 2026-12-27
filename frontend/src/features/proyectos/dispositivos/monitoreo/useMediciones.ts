import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { dispositivosApi, mensajeDeError } from '@/api/dispositivos'
import type { Medicion } from '@/types/iot'
import { ESTRATEGIAS_RANGO, type RangoId, type RangoPersonalizado } from './rango'

export interface OpcionesMediciones {
  rango: RangoId
  personalizado?: RangoPersonalizado
  /** Tope de puntos a traer para el gráfico y la tabla (más recientes primero). */
  pageSize?: number
}

export interface ResultadoMediciones {
  /** En orden cronológico (del más antiguo al más reciente), listo para el gráfico. */
  mediciones: Medicion[]
  /** Total en el backend para el rango (puede superar `pageSize`). */
  total: number
  cargando: boolean
  error: string | null
  ventana: { desde?: string; hasta?: string }
  recargar: () => void
}

/**
 * Carga el histórico de mediciones de un dispositivo para el rango elegido.
 * La ventana `desde`/`hasta` la resuelve la estrategia de rango (patrón Strategy),
 * así el hook no tiene condicionales por tipo de rango.
 */
export function useMediciones(dispositivoId: number, opciones: OpcionesMediciones): ResultadoMediciones {
  const { rango, personalizado, pageSize = 500 } = opciones
  const [mediciones, setMediciones] = useState<Medicion[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const ventana = useMemo(
    () => ESTRATEGIAS_RANGO[rango].calcular(new Date(), personalizado),
    // El rango personalizado depende de sus fechas; los relativos se recalculan al cambiar `rango`.
    [rango, personalizado?.desde, personalizado?.hasta],
  )

  const peticionActiva = useRef<AbortController | null>(null)

  const cargar = useCallback(() => {
    peticionActiva.current?.abort()
    const control = new AbortController()
    peticionActiva.current = control
    setCargando(true)
    setError(null)
    dispositivosApi
      .mediciones(dispositivoId, { desde: ventana.desde, hasta: ventana.hasta, page: 1, page_size: pageSize }, { signal: control.signal })
      .then(({ data }) => {
        // El backend entrega las más recientes primero; el gráfico las quiere cronológicas.
        setMediciones([...data.results].reverse())
        setTotal(data.count)
      })
      .catch((err) => {
        if (axios.isCancel(err)) return
        setError(mensajeDeError(err, 'No se pudieron cargar las mediciones.'))
        setMediciones([])
        setTotal(0)
      })
      .finally(() => {
        if (!control.signal.aborted) setCargando(false)
      })
  }, [dispositivoId, ventana.desde, ventana.hasta, pageSize])

  useEffect(() => {
    cargar()
    return () => peticionActiva.current?.abort()
  }, [cargar, intento])

  const recargar = useCallback(() => setIntento((n) => n + 1), [])

  return { mediciones, total, cargando, error, ventana, recargar }
}
