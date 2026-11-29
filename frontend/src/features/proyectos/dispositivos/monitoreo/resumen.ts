import type { Medicion, VariableMedicion } from '@/types/iot'
import type { MetaVariable } from './variables'

export interface Estadistica {
  prom: number | null
  min: number | null
  max: number | null
  n: number
}

export interface FilaResumen {
  /** Inicio de la hora (ISO 8601). */
  horaInicio: string
  porVariable: Record<VariableMedicion, Estadistica>
}

function estadistica(valores: number[]): Estadistica {
  if (valores.length === 0) return { prom: null, min: null, max: null, n: 0 }
  const suma = valores.reduce((a, b) => a + b, 0)
  return { prom: suma / valores.length, min: Math.min(...valores), max: Math.max(...valores), n: valores.length }
}

/**
 * Agrupa las mediciones por hora y calcula promedio, mínimo y máximo de cada variable.
 * Devuelve las horas de la más reciente a la más antigua.
 */
export function resumenPorHora(mediciones: Medicion[], variables: MetaVariable[]): FilaResumen[] {
  const cubos = new Map<string, Medicion[]>()
  for (const m of mediciones) {
    const d = new Date(m.fecha_hora)
    d.setMinutes(0, 0, 0)
    const clave = d.toISOString()
    const lista = cubos.get(clave) ?? []
    lista.push(m)
    cubos.set(clave, lista)
  }
  const filas: FilaResumen[] = []
  for (const [horaInicio, lista] of cubos) {
    const porVariable = {} as Record<VariableMedicion, Estadistica>
    for (const v of variables) {
      const valores = lista.map((m) => m[v.clave]).filter((x): x is number => x != null)
      porVariable[v.clave] = estadistica(valores)
    }
    filas.push({ horaInicio, porVariable })
  }
  filas.sort((a, b) => b.horaInicio.localeCompare(a.horaInicio))
  return filas
}
