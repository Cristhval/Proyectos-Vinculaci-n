/**
 * Pruebas de aceptación del inicio de sesión con Firebase, contra los servicios REALES en local:
 *   emulador oficial de Firebase Auth (9099) · auth-service (8001) · API (8000) · frontend (5173).
 *
 * No usa ningún proyecto de Firebase ni credenciales: "demo-…" es un id que el emulador reserva
 * para trabajar sin conexión con Google. Las bases son temporales, en `e2e-firebase/.tmp/`.
 *
 *   npm run test:e2e:firebase
 */
import { defineConfig, devices } from '@playwright/test'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RAIZ = path.resolve(__dirname, '..')
const CARPETA = path.resolve(__dirname, 'e2e-firebase')
const TMP = path.join(CARPETA, '.tmp')
const PROYECTO = 'demo-vinculacion'

if (!process.env.E2E_PREPARADO) {
  rmSync(TMP, { recursive: true, force: true })
  mkdirSync(TMP, { recursive: true })
  process.env.E2E_PASSWORD ??= 'Prueba.E2E.2026'
  process.env.E2E_PREPARADO = '1'
}

const PYTHON = process.env.E2E_PYTHON
  ?? [path.join(RAIZ, '.venv', 'Scripts', 'python.exe'), path.join(RAIZ, '.venv', 'bin', 'python')].find(existsSync)
  ?? 'python'
const py = `"${PYTHON}"`
const FIREBASE_CLI = process.env.E2E_FIREBASE_CLI ?? 'npx --yes firebase-tools@15'

const entornoComun = {
  DEBUG: 'True',
  SECRET_KEY: 'solo-para-pruebas-e2e',
  FRONTEND_URL: 'http://localhost:5173',
  AUTH_PROVEEDOR: 'firebase',
  FIREBASE_PROJECT_ID: PROYECTO,
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  PYTHONUTF8: '1',
}

export default defineConfig({
  testDir: './e2e-firebase',
  outputDir: './e2e-firebase/.tmp/resultados',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173', locale: 'es-EC', trace: 'retain-on-failure',
    // Opcional: un Chromium ya instalado, en lugar del que descarga Playwright.
    launchOptions: { executablePath: process.env.E2E_CHROMIUM },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'firebase',
      cwd: CARPETA,
      command: `${FIREBASE_CLI} emulators:start --only auth --project ${PROYECTO}`,
      url: 'http://127.0.0.1:9099/',
      timeout: 180_000,
    },
    {
      name: 'auth-service',
      cwd: path.join(RAIZ, 'auth_service'),
      command: `${py} manage.py migrate --noinput && ${py} manage.py sembrar_e2e && ${py} manage.py runserver 127.0.0.1:8001 --noreload`,
      url: 'http://127.0.0.1:8001/salud/',
      timeout: 180_000,
      env: {
        ...entornoComun,
        DATABASE_URL: `sqlite:///${path.join(TMP, 'auth.sqlite3').replace(/\\/g, '/')}`,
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
      env: { ...entornoComun, DB_ENGINE: 'django.db.backends.sqlite3', DB_NAME: path.join(TMP, 'api.sqlite3') },
    },
    {
      name: 'frontend',
      cwd: __dirname,
      command: 'npm run dev -- --port 5173 --strictPort',
      url: 'http://localhost:5173',
      timeout: 120_000,
      env: {
        VITE_AUTH_URL: 'http://127.0.0.1:8001/api/auth', VITE_API_URL: '/api/v1',
        VITE_AUTH_PROVEEDOR: 'firebase', VITE_FIREBASE_API_KEY: 'clave-del-emulador',
        VITE_FIREBASE_PROJECT_ID: PROYECTO, VITE_FIREBASE_EMULADOR: 'http://127.0.0.1:9099',
      },
    },
  ],
})
