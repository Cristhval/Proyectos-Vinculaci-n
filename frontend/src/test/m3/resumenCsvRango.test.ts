/** M3 · HU-30: resumen por hora, exportación CSV y rangos del historial (lógica del frontend). */
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { resumenPorHora } from '@/features/proyectos/dispositivos/monitoreo/resumen'
import { medicionesACSV, resumenACSV, reunirMediciones } from '@/features/proyectos/dispositivos/monitoreo/csv'
import { ESTRATEGIAS_RANGO } from '@/features/proyectos/dispositivos/monitoreo/rango'
import { META_VARIABLES } from '@/features/proyectos/dispositivos/monitoreo/variables'
import type { Medicion } from '@/types/iot'
import { API, servidor } from '../msw/servidor'
import { medicion } from './datos'

const VARIABLES = [META_VARIABLES.temperatura, META_VARIABLES.humedad, META_VARIABLES.co2]

describe('HU-30 Resumen por hora', () => {
  it('IT-FE-30.5 agrupa por hora con promedio, mínimo y máximo de cada variable', () => {
    const mediciones: Medicion[] = [
      medicion({ id: 1, fecha_hora: '2026-12-29T16:05:00Z', temperatura: 23.5, humedad: 63 }),
      medicion({ id: 2, fecha_hora: '2026-12-29T16:40:00Z', temperatura: 23.9, humedad: 63 }),
      medicion({ id: 3, fecha_hora: '2026-12-29T16:55:00Z', temperatura: 23.4, humedad: 90 }),
      medicion({ id: 4, fecha_hora: '2026-12-29T17:10:00Z', temperatura: 24.0, humedad: 73 }),
    ]
    const filas = resumenPorHora(mediciones, VARIABLES)
    expect(filas).toHaveLength(2)
    // De la hora más reciente a la más antigua.
    expect(filas[0]!.horaInicio).toBe('2026-12-29T17:00:00.000Z')
    const hora16 = filas[1]!.porVariable
    expect(hora16.temperatura.prom).toBeCloseTo(23.6, 5)
    expect(hora16.temperatura.min).toBe(23.4)
    expect(hora16.temperatura.max).toBe(23.9)
    expect(hora16.humedad).toMatchObject({ prom: 72, min: 63, max: 90, n: 3 })
  })

  it('IT-FE-30.5 ignora los valores vacíos y deja "sin dato" la variable que no llegó', () => {
    const filas = resumenPorHora([
      medicion({ fecha_hora: '2026-12-29T16:05:00Z', temperatura: 20, co2: null }),
      medicion({ id: 2, fecha_hora: '2026-12-29T16:10:00Z', temperatura: 22, co2: null }),
    ], VARIABLES)
    expect(filas[0]!.porVariable.temperatura).toMatchObject({ prom: 21, n: 2 })
    expect(filas[0]!.porVariable.co2).toEqual({ prom: null, min: null, max: null, n: 0 })
  })

  it('IT-FE-30.5 sin mediciones no hay filas', () => {
    expect(resumenPorHora([], VARIABLES)).toEqual([])
  })
})

describe('HU-30 Exportación CSV', () => {
  it('IT-FE-30.6 el CSV de mediciones lleva fecha, hora y cada variable con su unidad', () => {
    const csv = medicionesACSV([
      medicion({ fecha_hora: '2026-12-29T16:38:00Z', temperatura: 23.9, humedad: 63, co2: 420 }),
      medicion({ id: 2, fecha_hora: '2026-12-29T16:39:00Z', temperatura: 24.9, humedad: 90, co2: null }),
    ], VARIABLES)
    const lineas = csv.split('\r\n')
    expect(lineas[0]).toBe('Fecha y hora;Temperatura (°C);Humedad (%);CO₂ (ppm)')
    expect(lineas[1]).toBe('2026-12-29T16:38:00Z;23.9;63;420')
    expect(lineas[2]).toBe('2026-12-29T16:39:00Z;24.9;90;')
  })

  it('IT-FE-30.6 el CSV del resumen lleva promedio, mínimo y máximo por variable', () => {
    const filas = resumenPorHora([
      medicion({ fecha_hora: '2026-12-29T16:05:00Z', temperatura: 23.5, humedad: 63, co2: 420 }),
      medicion({ id: 2, fecha_hora: '2026-12-29T16:40:00Z', temperatura: 23.9, humedad: 65, co2: 430 }),
    ], VARIABLES)
    const [encabezado, fila] = resumenACSV(filas, VARIABLES).split('\r\n')
    expect(encabezado!.split(';')).toEqual([
      'Hora',
      'Temperatura prom (°C)', 'Temperatura mín (°C)', 'Temperatura máx (°C)',
      'Humedad prom (%)', 'Humedad mín (%)', 'Humedad máx (%)',
      'CO₂ prom (ppm)', 'CO₂ mín (ppm)', 'CO₂ máx (ppm)',
    ])
    expect(fila).toBe('2026-12-29T16:00:00.000Z;23.7;23.5;23.9;64;63;65;425;420;430')
  })

  it('IT-FE-30.6 la exportación recorre todas las páginas y queda en orden cronológico', async () => {
    const paginas: Record<string, { results: Medicion[]; next: string | null }> = {
      1: { results: [medicion({ id: 3, fecha_hora: '2026-12-29T16:03:00Z' }), medicion({ id: 2, fecha_hora: '2026-12-29T16:02:00Z' })], next: 'pagina-2' },
      2: { results: [medicion({ id: 1, fecha_hora: '2026-12-29T16:01:00Z' })], next: null },
    }
    const pedidas: string[] = []
    servidor.use(http.get(`${API}/dispositivos/7/mediciones/`, ({ request }) => {
      const page = new URL(request.url).searchParams.get('page') ?? '1'
      pedidas.push(page)
      return HttpResponse.json({ count: 3, previous: null, ...paginas[page] })
    }))
    const todas = await reunirMediciones(7, { desde: '2026-12-29T00:00:00Z' })
    expect(pedidas).toEqual(['1', '2'])
    expect(todas.map((m) => m.id)).toEqual([1, 2, 3])
  })
})

describe('HU-30 Rangos del historial', () => {
  const ahora = new Date('2026-12-29T21:00:00Z')

  it.each([
    ['24h', '2026-12-28T21:00:00.000Z'],
    ['7d', '2026-12-22T21:00:00.000Z'],
    ['30d', '2026-11-29T21:00:00.000Z'],
  ] as const)('IT-FE-30.1 el rango %s pide desde %s hasta el presente', (id, desde) => {
    expect(ESTRATEGIAS_RANGO[id].calcular(ahora)).toEqual({ desde })
  })

  it('IT-FE-30.1 el rango personalizado envía las fechas elegidas', () => {
    expect(ESTRATEGIAS_RANGO.personalizado.calcular(ahora, { desde: '2026-12-20', hasta: '2026-12-29' }))
      .toEqual({ desde: '2026-12-20', hasta: '2026-12-29' })
    expect(ESTRATEGIAS_RANGO.personalizado.calcular(ahora, {})).toEqual({ desde: undefined, hasta: undefined })
  })
})
