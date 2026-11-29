/**
 * Patrón Strategy para el rango de fechas del histórico de mediciones (Módulo 3).
 * Cada estrategia sabe calcular su ventana `desde`/`hasta` (ISO 8601 o AAAA-MM-DD),
 * de modo que el hook y la UI no tengan condicionales por tipo de rango.
 */

export type RangoId = '24h' | '7d' | '30d' | 'personalizado'

export interface VentanaRango {
  desde?: string
  hasta?: string
}

export interface RangoPersonalizado {
  /** AAAA-MM-DD (el backend interpreta el día completo). */
  desde?: string
  hasta?: string
}

export interface EstrategiaRango {
  id: RangoId
  etiqueta: string
  /** Calcula la ventana a enviar al backend. `ahora` se inyecta para poder probarlo. */
  calcular(ahora: Date, personalizado?: RangoPersonalizado): VentanaRango
}

const diasAtras = (ahora: Date, dias: number): string =>
  new Date(ahora.getTime() - dias * 24 * 60 * 60 * 1000).toISOString()

/** Ventana relativa: desde hace N días hasta ahora (hasta se omite = "hasta el presente"). */
function relativa(id: RangoId, etiqueta: string, dias: number): EstrategiaRango {
  return { id, etiqueta, calcular: (ahora) => ({ desde: diasAtras(ahora, dias) }) }
}

export const ESTRATEGIAS_RANGO: Record<RangoId, EstrategiaRango> = {
  '24h': relativa('24h', 'Últimas 24 h', 1),
  '7d': relativa('7d', '7 días', 7),
  '30d': relativa('30d', '30 días', 30),
  personalizado: {
    id: 'personalizado',
    etiqueta: 'Personalizado',
    calcular: (_ahora, personalizado) => ({
      desde: personalizado?.desde || undefined,
      hasta: personalizado?.hasta || undefined,
    }),
  },
}

export const RANGOS_ORDEN: RangoId[] = ['24h', '7d', '30d', 'personalizado']
