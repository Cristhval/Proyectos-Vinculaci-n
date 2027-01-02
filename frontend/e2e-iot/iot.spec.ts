import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { api, entrarComo, proyectoEnEstado } from '../e2e/soporte/entorno'

const IOT = 'http://127.0.0.1:8002/api/v1'
const CAPTURA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'e2e', '.tmp', 'monitoreo-iot.png')

const enviar = (token: string, url = IOT) => fetch(`${url}/iot/mediciones/`, {
  method: 'POST',
  headers: { Authorization: `Device ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ temperatura: 24.9, humedad: 65, co2: 612 }),
})

test('el equipo envía al servicio IoT y la web lo muestra leyendo de ahí', async ({ page }) => {
  const proyecto = await proyectoEnEstado('Planta en maceta con monitoreo', 'EN_EJECUCION')
  await api('DOCENTE', 'POST', `/proyectos/${proyecto.id}/monitoreo/`, { activo: true })
  const { data } = await api('DOCENTE', 'POST', `/proyectos/${proyecto.id}/dispositivos/`, {
    identificador: `esp32-${proyecto.id}`, nombre: 'Sensor de la maceta',
  })
  const { token, dispositivo } = data

  await test.step('El ESP32 envía una medición y la segunda seguida se frena', async () => {
    expect((await enviar(token)).status).toBe(201)
    expect((await enviar(token)).status).toBe(429)
    expect((await enviar(token, 'http://127.0.0.1:8000/api/v1')).status).toBe(429) // dirección antigua
  })

  await test.step('La web la muestra, leyendo del servicio IoT y sin enviarle la sesión', async () => {
    const sesion = await entrarComo(page, 'DOCENTE')
    const alServicio: string[] = []
    page.on('request', (r) => {
      if (r.url().startsWith(IOT) && r.method() === 'GET') alServicio.push(r.headers().authorization ?? '')
    })
    await page.goto(`/docente/proyectos/${proyecto.id}`)
    await page.getByRole('tab', { name: /dispositivos/i }).or(page.getByRole('button', { name: /^dispositivos/i })).first().click()
    await expect(page.getByText('En línea').first()).toBeVisible()
    await page.getByText('Ver monitoreo').first().click()
    await expect(page.getByText('24.9').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(alServicio.length).toBeGreaterThan(0)
    expect(alServicio).not.toContain(`Bearer ${sesion.access}`)
    await page.screenshot({ path: CAPTURA, fullPage: true })
  })

  await test.step('Al dar de baja el equipo, el servicio IoT rechaza su token', async () => {
    await api('DOCENTE', 'POST', `/dispositivos/${dispositivo.id}/baja/`, {})
    expect((await enviar(token)).status).toBe(401)
  })
})
