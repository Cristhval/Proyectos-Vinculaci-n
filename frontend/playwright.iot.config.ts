/**
 * Recorrido del IoT separado: los servicios de playwright.config.ts más el servicio IoT
 * (servicio_iot/servidor_local.py, con DynamoDB simulado; no usa ninguna cuenta de AWS).
 *
 *   pip install -r ../servicio_iot/requirements-dev.txt
 *   npm run test:e2e:iot
 */
import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import base from './playwright.config'

process.env.E2E_IOT_CLAVE ??= randomBytes(32).toString('hex')
const IOT_SERVICIO_CLAVE = process.env.E2E_IOT_CLAVE
const servicios = Array.isArray(base.webServer) ? base.webServer : []
const api = servicios.find((s) => s.name === 'api')!
const python = api.command.split(' manage.py')[0]

export default defineConfig({
  ...base,
  testDir: './e2e-iot',
  webServer: [
    ...servicios.map((s) => (s === api
      ? { ...s, env: { ...s.env, IOT_PROVEEDOR: 'aws', IOT_SERVICIO_URL: 'http://127.0.0.1:8002', IOT_SERVICIO_CLAVE } }
      : s)),
    {
      name: 'servicio-iot',
      cwd: path.join(api.cwd!, 'servicio_iot'),
      command: `${python} servidor_local.py`,
      url: 'http://127.0.0.1:8002/salud',
      timeout: 60_000,
      reuseExistingServer: false,
      env: { IOT_SERVICIO_CLAVE },
    },
  ],
})
