import type { Dispositivo, VariableMedicion } from '@/types/iot'

export interface MetaVariable {
  clave: VariableMedicion
  etiqueta: string
  unidad: string
  /** Color institucional de la paleta de gráficos (ApexCharts.PALETTE). */
  color: string
  /** Decimales al mostrar el valor. */
  decimales: number
}

/** Metadatos de cada variable ambiental: etiqueta, unidad y color institucional. */
export const META_VARIABLES: Record<VariableMedicion, MetaVariable> = {
  temperatura: { clave: 'temperatura', etiqueta: 'Temperatura', unidad: '°C', color: '#D97706', decimales: 1 },
  humedad: { clave: 'humedad', etiqueta: 'Humedad', unidad: '%', color: '#0284C7', decimales: 0 },
  co2: { clave: 'co2', etiqueta: 'CO₂', unidad: 'ppm', color: '#16A34A', decimales: 0 },
}

/**
 * Umbrales de referencia (línea punteada en el gráfico), según la entrevista al agrónomo:
 * temperatura 10 y 35 °C, humedad 85 %. El CO₂ no tiene umbral definido.
 */
export const UMBRALES_VARIABLE: Record<VariableMedicion, number[]> = {
  temperatura: [10, 35],
  humedad: [85],
  co2: [],
}

/** Variables que realmente mide el dispositivo (solo esas se muestran). */
export function variablesDe(dispositivo: Dispositivo): MetaVariable[] {
  const activas: VariableMedicion[] = []
  if (dispositivo.mide_temperatura) activas.push('temperatura')
  if (dispositivo.mide_humedad) activas.push('humedad')
  if (dispositivo.mide_co2) activas.push('co2')
  return activas.map((v) => META_VARIABLES[v])
}

/** Formatea un valor con su unidad, o "—" si no hay dato. */
export function formatValor(valor: number | null | undefined, meta: MetaVariable): string {
  if (valor == null) return '—'
  return `${valor.toFixed(meta.decimales)} ${meta.unidad}`
}
