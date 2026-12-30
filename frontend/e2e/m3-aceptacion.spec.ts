/**
 * M3 · Pruebas de aceptación E2E (Dado / Cuando / Entonces) del monitoreo: HU-29 y HU-30.
 * Corren contra los servicios reales en local, como las del M1. Cada escenario prepara por API
 * un proyecto en ejecución con monitoreo activo y un dispositivo, y envía la medición con el
 * token del dispositivo (`Authorization: Device <token>`), igual que el ESP32.
 *
 * Los escenarios con `test.fail()` describen un criterio que HOY NO SE CUMPLE por un bug
 * documentado en docs/pruebas/m3-informe-pruebas.md. Cuando se corrija, Playwright avisará.
 */
import { expect, test, type Page } from '@playwright/test'
import { API, api, entrarComo, proyectoEnEstado, sesion, type Rol } from './soporte/entorno'

const unico = () => Date.now().toString(36).slice(-5)

interface Lectura { temperatura: number; humedad: number; co2: number }

/** Proyecto en ejecución con monitoreo activo, un dispositivo registrado y una lectura enviada. */
async function proyectoConLectura(lectura: Lectura = { temperatura: 23.9, humedad: 63, co2: 420 }) {
  const proyecto = await proyectoEnEstado(`Maceta piloto E2E ${unico()}`, 'EN_EJECUCION')
  await api('DOCENTE', 'POST', `/proyectos/${proyecto.id}/monitoreo/`, { activo: true })
  const registro = await api('DOCENTE', 'POST', `/proyectos/${proyecto.id}/dispositivos/`, {
    identificador: `esp32-e2e-${unico()}`, nombre: 'Maceta piloto',
    mide_temperatura: true, mide_humedad: true, mide_co2: true,
  })
  const { dispositivo, token } = registro.data
  const envio = await fetch(`${API}/iot/mediciones/`, {
    method: 'POST',
    headers: { Authorization: `Device ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(lectura),
  })
  expect(envio.status, await envio.text()).toBe(201)
  return { proyecto, dispositivo }
}

/** Abre la pestaña Dispositivos del proyecto y entra al monitoreo del equipo. */
async function abrirMonitoreo(page: Page, rol: Rol, proyectoId: number) {
  await entrarComo(page, rol)
  await page.goto(`/${rol.toLowerCase()}/proyectos/${proyectoId}`)
  await page.getByRole('tab', { name: /dispositivos/i }).click()
  await page.getByRole('button', { name: 'Ver monitoreo' }).first().click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
}

test.describe('M3 · Aceptación', () => {
  test('E2E-M3-01 [HU-29] El Docente ve la última lectura del ESP32 con su unidad y hora', async ({ page }) => {
    let proyectoId = 0
    await test.step('Dado un dispositivo que acaba de enviar 23.9 °C, 63 % y 420 ppm', async () => {
      proyectoId = (await proyectoConLectura()).proyecto.id
    })

    await test.step('Cuando el Docente abre su monitoreo', async () => {
      await abrirMonitoreo(page, 'DOCENTE', proyectoId)
    })

    await test.step('Entonces ve cada variable con su unidad, la hora de la lectura y el estado En línea', async () => {
      await expect(page.getByText('Temperatura: 23.9 °C, Humedad: 63 %, CO₂: 420 ppm')).toBeAttached()
      await expect(page.getByText(/Última lectura hace/)).toBeVisible()
      await expect(page.getByText('En línea').first()).toBeVisible()
    })
  })

  test('E2E-M3-02 [HU-30] El Estudiante del proyecto consulta el resumen por hora y la tabla detallada', async ({ page }) => {
    let proyectoId = 0
    await test.step('Dado un proyecto con una lectura en el que participa el Estudiante', async () => {
      proyectoId = (await proyectoConLectura({ temperatura: 24.5, humedad: 70, co2: 430 })).proyecto.id
      await api('DOCENTE', 'POST', '/participantes/', {
        proyecto: proyectoId, usuario: sesion('ESTUDIANTE').user.id, rol: 'ESTUDIANTE', horas_comprometidas: '20',
      })
    })

    await test.step('Cuando abre el monitoreo y despliega la tabla detallada', async () => {
      await abrirMonitoreo(page, 'ESTUDIANTE', proyectoId)
      await page.getByRole('button', { name: /tabla detallada \(1\)/i }).click()
    })

    await test.step('Entonces el resumen por hora y la tabla muestran la medición', async () => {
      const resumen = page.locator('section').filter({ has: page.getByRole('heading', { name: /resumen por hora/i }) })
      await expect(resumen.getByText('24.5').first()).toBeVisible()
      await expect(page.getByRole('cell', { name: '24.5 °C' })).toBeVisible()
      await expect(page.getByRole('cell', { name: '70 %' })).toBeVisible()
    })
  })

  test('E2E-M3-03 [HU-30] El Docente exporta todas las mediciones en CSV', async ({ page }) => {
    let proyectoId = 0
    await test.step('Dado un dispositivo con una lectura', async () => {
      proyectoId = (await proyectoConLectura()).proyecto.id
    })

    await test.step('Cuando elige "Exportar CSV → Todas las mediciones"', async () => {
      await abrirMonitoreo(page, 'DOCENTE', proyectoId)
    })

    await test.step('Entonces se descarga el CSV con el encabezado y la lectura', async () => {
      const descarga = page.waitForEvent('download')
      await page.getByText('Exportar CSV').click()
      await page.getByText('Todas las mediciones').click()
      const archivo = await descarga
      expect(archivo.suggestedFilename()).toMatch(/^mediciones-esp32-e2e-.+\.csv$/)
      const ruta = await archivo.path()
      const { readFileSync } = await import('node:fs')
      const contenido = readFileSync(ruta, 'utf8').replace(/^\uFEFF/, '').split('\r\n')
      expect(contenido[0]).toBe('Fecha y hora;Temperatura (°C);Humedad (%);CO₂ (ppm)')
      expect(contenido[1]).toMatch(/;23\.9;63;420$/)
    })
  })

  test('E2E-M3-04 [HU-29] Una temperatura fuera de rango se resalta en rojo', async ({ page }) => {
    test.fail(true, 'BUG-23: el indicador no cambia de color fuera del rango de referencia')
    let proyectoId = 0
    await test.step('Dado un dispositivo que envió 36.5 °C (umbral de referencia: 35 °C)', async () => {
      proyectoId = (await proyectoConLectura({ temperatura: 36.5, humedad: 63, co2: 420 })).proyecto.id
    })

    await test.step('Cuando el Docente abre su monitoreo', async () => {
      await abrirMonitoreo(page, 'DOCENTE', proyectoId)
    })

    await test.step('Entonces el valor de temperatura se ve en rojo', async () => {
      const valor = page.locator('p.tabular-nums').filter({ hasText: '36.5' })
      await expect(valor).toHaveClass(/red|error|danger/, { timeout: 5_000 })
    })
  })
})
