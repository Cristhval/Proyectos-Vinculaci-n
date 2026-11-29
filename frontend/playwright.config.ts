/**
 * Pruebas de aceptación E2E del Módulo 1 contra los servicios REALES en local:
 *   auth-service (127.0.0.1:8001) · API Django (127.0.0.1:8000) · frontend Vite (localhost:5173).
 *
 * Cada ejecución usa bases SQLite nuevas en `e2e/.tmp/` y un par de claves RSA temporal, así que
 * no toca `db.sqlite3` ni ningún .env. Las cuentas son ficticias (ver `auth_service/.../sembrar_e2e.py`).
 *
 *   npx playwright install chromium   # una sola vez
 *   npm run test:e2e
 */
import { defineConfig, devices } from '@playwright/test'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const RAIZ = path.resolve(__dirname, '..')
const TMP = path.resolve(__dirname, 'e2e', '.tmp')

// La configuración se evalúa también en cada worker: el entorno se prepara una sola vez.
if (!process.env.E2E_PREPARADO) {
  rmSync(TMP, { recursive: true, force: true })
  mkdirSync(TMP, { recursive: true })
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  })
  process.env.E2E_JWT_PRIVATE = privateKey
  process.env.E2E_JWT_PUBLIC = publicKey
  process.env.E2E_PASSWORD ??= 'Prueba.E2E.2026'
  process.env.E2E_PREPARADO = '1'
}

const PYTHON = process.env.E2E_PYTHON
  ?? [path.join(RAIZ, '.venv', 'Scripts', 'python.exe'), path.join(RAIZ, '.venv', 'bin', 'python')].find(existsSync)
  ?? 'python'
const py = `"${PYTHON}"`

const entornoComun = {
  DEBUG: 'True',
  SECRET_KEY: 'solo-para-pruebas-e2e',
  FRONTEND_URL: 'http://localhost:5173',
  JWT_ISSUER: 'vinculacion-auth', JWT_AUDIENCE: 'vinculacion-api',
  AUTH_ISSUER: 'vinculacion-auth', AUTH_AUDIENCE: 'vinculacion-api',
  EMAIL_BACKEND: 'django.core.mail.backends.locmem.EmailBackend',
  PYTHONUTF8: '1',
}

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.tmp/resultados',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'e2e/.tmp/reporte', open: 'never' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'es-EC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'auth-service',
      cwd: path.join(RAIZ, 'auth_service'),
      command: `${py} manage.py migrate --noinput && ${py} manage.py sembrar_e2e && ${py} manage.py runserver 127.0.0.1:8001 --noreload`,
      url: 'http://127.0.0.1:8001/admin/login/',
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ...entornoComun,
        DATABASE_URL: `sqlite:///${path.join(TMP, 'auth.sqlite3').replace(/\\/g, '/')}`,
        JWT_PRIVATE_KEY: process.env.E2E_JWT_PRIVATE!,
        JWT_PUBLIC_KEY: process.env.E2E_JWT_PUBLIC!,
        E2E_PASSWORD: process.env.E2E_PASSWORD!,
        RECAPTCHA_SECRET_KEY: '',
      },
    },
    {
      name: 'api',
      cwd: RAIZ,
      command: `${py} manage.py migrate --noinput && ${py} manage.py runserver 127.0.0.1:8000 --noreload`,
      url: 'http://127.0.0.1:8000/salud/',
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ...entornoComun,
        DB_ENGINE: 'django.db.backends.sqlite3',
        DB_NAME: path.join(TMP, 'api.sqlite3'),
        AUTH_PUBLIC_KEY: process.env.E2E_JWT_PUBLIC!,
      },
    },
    {
      name: 'frontend',
      cwd: __dirname,
      command: 'npm run dev -- --port 5173 --strictPort',
      url: 'http://localhost:5173',
      timeout: 120_000,
      reuseExistingServer: false,
      env: { VITE_AUTH_URL: 'http://127.0.0.1:8001/api/auth', VITE_API_URL: '/api/v1' },
    },
  ],
})
