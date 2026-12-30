/** M3 · HU-29 y HU-30: vista de monitoreo de un dispositivo contra la API simulada con MSW. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'react-hot-toast'
import MonitoreoDispositivo from '@/features/proyectos/dispositivos/monitoreo/MonitoreoDispositivo'
import type { Dispositivo, Medicion } from '@/types/iot'
import { API, servidor } from '../msw/servidor'
import { iniciarSesionComo } from '../utils'
import { dispositivo, medicion, paginaMediciones } from './datos'

// ApexCharts necesita un navegador real (SVG con medidas): en jsdom se reemplaza por un resumen de la serie.
vi.mock('@/components/charts/ApexCharts', () => ({
  ApexChart: ({ series }: { series: { name: string; data: unknown[] }[] }) => (
    <div data-testid="grafico">{`${series[0]!.name}: ${series[0]!.data.length} puntos`}</div>
  ),
}))

/** Mediciones cada minuto hacia atrás desde ahora (la más reciente primero en el backend). */
function ultimosMinutos(cantidad: number, cambios: (i: number) => Partial<Medicion> = () => ({})): Medicion[] {
  const ahora = Date.now()
  return Array.from({ length: cantidad }, (_, i) => medicion({
    id: cantidad - i,
    fecha_hora: new Date(ahora - i * 60_000).toISOString(),
    temperatura: 23 + (i % 3) / 10,
    ...cambios(i),
  }))
}

interface OpcionesBackend {
  /** Las consultas con rango (`desde`) no encuentran nada, aunque el dispositivo sí tenga lecturas. */
  rangoVacio?: boolean
}

/** Backend de mediciones: pagina como DRF y cuenta las consultas de la tarjeta "Tiempo real" (page_size=1). */
function backendDeMediciones(mediciones: Medicion[], { rangoVacio = false }: OpcionesBackend = {}) {
  const consultas = { tiempoReal: 0 }
  servidor.use(http.get(`${API}/dispositivos/7/mediciones/`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const pageSize = Number(params.get('page_size') ?? 10)
    if (pageSize === 1 && !params.get('desde')) consultas.tiempoReal += 1
    const lista = rangoVacio && params.get('desde') ? [] : mediciones
    return HttpResponse.json(paginaMediciones(lista, pageSize, Number(params.get('page') ?? 1)))
  }))
  return consultas
}

function abrir(cambios: Partial<Dispositivo> = {}) {
  iniciarSesionComo('DOCENTE')
  return render(
    <>
      <Toaster />
      <MonitoreoDispositivo dispositivo={dispositivo(cambios)} onVolver={() => {}} />
    </>,
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('HU-29 Mediciones en tiempo real', () => {
  it('IT-FE-29.1 muestra el último valor de cada variable con su unidad y la hora de la lectura', async () => {
    backendDeMediciones([
      medicion({ id: 2, fecha_hora: new Date().toISOString(), temperatura: 23.9, humedad: 63, co2: 420 }),
      medicion({ id: 1, fecha_hora: new Date(Date.now() - 60_000).toISOString(), temperatura: 21 }),
    ])
    abrir()
    expect(await screen.findByText('Temperatura: 23.9 °C, Humedad: 63 %, CO₂: 420 ppm')).toBeInTheDocument()
    expect(screen.getByText(/Última lectura hace/)).toBeInTheDocument()
    for (const unidad of ['°C', '%', 'ppm']) {
      expect(screen.getAllByText(unidad).length).toBeGreaterThan(0)
    }
  })

  it('IT-FE-29.1 solo muestra las variables que mide el dispositivo', async () => {
    backendDeMediciones([medicion({ fecha_hora: new Date().toISOString(), co2: null })])
    abrir({ mide_co2: false })
    expect(await screen.findByText('Temperatura: 23.9 °C, Humedad: 63 %')).toBeInTheDocument()
    expect(screen.queryByText('CO₂')).not.toBeInTheDocument()
  })

  // BUG-22: la tarjeta se refresca cada 60 s ("Se actualiza cada minuto") y la HU pide 10 s como máximo.
  it.fails('IT-FE-29.2 vuelve a consultar la última lectura en 10 segundos como máximo', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const consultas = backendDeMediciones(ultimosMinutos(3))
    abrir()
    await screen.findByText('Temperatura: 23.0 °C, Humedad: 63 %, CO₂: 420 ppm')
    const antes = consultas.tiempoReal
    await vi.advanceTimersByTimeAsync(10_000)
    await waitFor(() => expect(consultas.tiempoReal).toBeGreaterThan(antes), { timeout: 1000 })
  })

  // BUG-23: el indicador no cambia de color cuando el valor sale del rango de referencia (≥ 35 °C).
  it.fails('IT-FE-29.3 un valor fuera de rango se resalta en rojo', async () => {
    backendDeMediciones([medicion({ fecha_hora: new Date().toISOString(), temperatura: 36.2 })])
    abrir()
    // El primer "36.2" es la tarjeta de Tiempo real (el resto, el resumen por hora).
    const [valor] = await screen.findAllByText('36.2')
    expect(valor).toHaveClass('text-[28px]')
    expect(valor!.className).toMatch(/red|error|danger/)
  })

  it('IT-FE-29 un dispositivo que nunca envió datos muestra el aviso en lugar de los paneles', async () => {
    backendDeMediciones([])
    abrir({ ultima_lectura: null, estado_conexion: 'PENDIENTE', estado_conexion_display: 'Pendiente de primera lectura' })
    expect(await screen.findByText('Este dispositivo aún no ha enviado mediciones')).toBeInTheDocument()
    expect(screen.queryByText('Tiempo real')).not.toBeInTheDocument()
  })
})

describe('HU-30 Historial de mediciones', () => {
  it('IT-FE-30.2 la tabla detallada va de la medición más reciente a la más antigua, 10 por página', async () => {
    const mediciones = ultimosMinutos(12, (i) => ({ temperatura: 30 - i }))
    backendDeMediciones(mediciones)
    abrir()
    const user = userEvent.setup()
    const boton = await screen.findByRole('button', { name: /tabla detallada \(12\)/i })
    await user.click(boton)
    const seccion = boton.closest('section')!
    const filas = within(within(seccion).getByRole('table')).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(10)
    expect(within(filas[0]!).getByText('30.0 °C')).toBeInTheDocument()
    expect(within(filas[9]!).getByText('21.0 °C')).toBeInTheDocument()
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /siguiente/i }))
    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument()
    expect(screen.getByText('19.0 °C')).toBeInTheDocument()
  })

  it('IT-FE-30.3 muestra un gráfico de línea por variable con los puntos del rango', async () => {
    backendDeMediciones(ultimosMinutos(5))
    abrir()
    const graficos = await screen.findAllByTestId('grafico')
    expect(graficos.map((g) => g.textContent)).toEqual([
      'Temperatura: 5 puntos', 'Humedad: 5 puntos', 'CO₂: 5 puntos',
    ])
  })

  // BUG-24: con un rango sin datos se lee "Sin datos de temperatura en este rango." y la HU pide otro texto.
  it.fails('IT-FE-30.4 si no hay datos en el rango se muestra "No hay mediciones en este período"', async () => {
    backendDeMediciones(ultimosMinutos(3), { rangoVacio: true })
    abrir()
    await userEvent.setup().click(await screen.findByRole('button', { name: '7 días' }))
    expect(await screen.findByText('No hay mediciones en este período')).toBeInTheDocument()
  })

  it('IT-FE-30.5 el resumen por hora muestra promedio, mínimo y máximo', async () => {
    const hora = new Date()
    hora.setMinutes(30, 0, 0)
    backendDeMediciones([
      medicion({ id: 3, fecha_hora: new Date(hora.getTime() - 10 * 60_000).toISOString(), temperatura: 24.0, humedad: 65, co2: 430 }),
      medicion({ id: 2, fecha_hora: new Date(hora.getTime() - 20 * 60_000).toISOString(), temperatura: 23.0, humedad: 61, co2: 410 }),
      medicion({ id: 1, fecha_hora: new Date(hora.getTime() - 25 * 60_000).toISOString(), temperatura: 23.5, humedad: 63, co2: 420 }),
    ])
    abrir()
    const resumen = (await screen.findByRole('heading', { name: /resumen por hora/i })).closest('section')!
    const fila = (await within(resumen).findAllByRole('row'))[2]!
    for (const valor of ['23.5', '23.0', '24.0', '63', '61', '65', '420', '410', '430']) {
      expect(within(fila).getByText(valor)).toBeInTheDocument()
    }
  })

  it('IT-FE-30.6 "Exportar CSV → Todas las mediciones" descarga el archivo del dispositivo', async () => {
    backendDeMediciones(ultimosMinutos(4))
    const crearUrl = vi.fn(() => 'blob:mediciones')
    Object.assign(URL, { createObjectURL: crearUrl, revokeObjectURL: vi.fn() })
    const descargas: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      descargas.push(this.download)
    })
    abrir()
    const user = userEvent.setup()
    await screen.findAllByTestId('grafico')
    await user.click(screen.getByText('Exportar CSV'))
    await user.click(await screen.findByText('Todas las mediciones'))
    await waitFor(() => expect(descargas).toHaveLength(1))
    expect(descargas[0]).toMatch(/^mediciones-esp32-maceta-01-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('4 mediciones exportadas')).toBeInTheDocument()
  })
})
