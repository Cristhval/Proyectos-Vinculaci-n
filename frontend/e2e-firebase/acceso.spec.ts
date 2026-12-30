import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const CAPTURAS = path.join(path.dirname(fileURLToPath(import.meta.url)), '.tmp', 'capturas')
const AUTH = 'http://127.0.0.1:8001/api/auth'
const EMULADOR = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const CLAVE = process.env.E2E_PASSWORD!
const ROLES = ['admin', 'coordinador', 'docente', 'estudiante', 'directivo'] as const
const correo = (rol: string) => `e2e.${rol}@prueba.unl.edu.ec`

async function entrar(page: Page, email: string, clave = CLAVE) {
  await page.goto('/login')
  await page.getByLabel('Correo institucional').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(clave)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
}

const estado = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage') ?? '{}').state)

async function tokenDe(email: string): Promise<string> {
  const r = await fetch(`${EMULADOR}/accounts:signInWithPassword?key=x`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: CLAVE, returnSecureToken: true }),
  })
  return (await r.json()).idToken
}

for (const rol of ROLES) {
  test(`${rol} entra con Firebase y llega a su panel`, async ({ page }) => {
    const enviadoAServicios: string[] = []
    page.on('request', (r) => {
      if (/:8001|\/api\/v1/.test(r.url()) && r.postData()?.includes(CLAVE)) enviadoAServicios.push(r.url())
    })
    await entrar(page, correo(rol))
    await page.waitForURL(/dashboard/)
    expect((await estado(page)).user.rol).toBe(rol.toUpperCase())
    expect(enviadoAServicios).toEqual([]) // la contraseña solo va a Firebase
    await expect(page.getByLabel('Correo institucional')).toBeHidden()
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: path.join(CAPTURAS, `${rol}.png`) })
  })
}

test('se puede entrar aunque auth-service esté caído', async ({ page }) => {
  await page.route('**/127.0.0.1:8001/**', (ruta) => ruta.abort())
  await entrar(page, correo('docente'))
  await page.waitForURL(/dashboard/)
})

test('una contraseña incorrecta no entra', async ({ page }) => {
  await entrar(page, correo('docente'), 'Otra.Clave.1')
  await expect(page.getByText('Correo o contraseña incorrectos.')).toBeVisible()
})

test('quien se crea una cuenta por su lado en Firebase no entra: no tiene rol', async ({ page }) => {
  const email = 'intruso@unl.edu.ec'
  await fetch(`${EMULADOR}/accounts:signUp?key=x`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: CLAVE, returnSecureToken: true }),
  })
  await entrar(page, email)
  await expect(page.getByText('Tu cuenta no tiene un rol asignado en el sistema.')).toBeVisible()
  expect((await estado(page)).isAuthenticated).toBe(false)
})

test('con el token vencido la sesión se renueva sola y sigue tras recargar', async ({ page }) => {
  await entrar(page, correo('docente'))
  await page.waitForURL(/dashboard/)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('auth-storage')!)
    s.state.accessToken = 'vencido'
    localStorage.setItem('auth-storage', JSON.stringify(s))
  })
  await page.goto('/perfil')
  await expect.poll(async () => (await estado(page)).accessToken).toMatch(/^ey/)
  await expect(page).not.toHaveURL(/login/)
})

test('el administrador cambia el rol y desactiva la cuenta, y Firebase lo respeta', async ({ page }) => {
  const admin = { Authorization: `Bearer ${await tokenDe(correo('admin'))}`, 'Content-Type': 'application/json' }
  const lista = await (await fetch(`${AUTH}/cuentas/?search=e2e_estudiante`, { headers: admin })).json()
  const url = `${AUTH}/cuentas/${lista.data.results[0].id}/`
  const editar = async (datos: object) =>
    expect((await fetch(url, { method: 'PATCH', headers: admin, body: JSON.stringify(datos) })).status).toBe(200)

  await editar({ rol: 'DOCENTE' })
  await entrar(page, correo('estudiante'))
  await page.waitForURL(/dashboard/)
  expect((await estado(page)).user.rol).toBe('DOCENTE')

  await editar({ rol: 'ESTUDIANTE', is_active: false })
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await entrar(page, correo('estudiante'))
  await expect(page.getByText(/Tu cuenta no está habilitada/)).toBeVisible()
  await editar({ is_active: true })
})

test('cada inicio de sesión queda en la auditoría de accesos', async () => {
  const cabeceras = { Authorization: `Bearer ${await tokenDe(correo('admin'))}` }
  const { data } = await (await fetch(`${AUTH}/accesos/?page_size=100`, { headers: cabeceras })).json()
  const entraron = new Set(data.results.filter((a: { exito: boolean }) => a.exito).map((a: { username: string }) => a.username))
  for (const rol of ROLES) expect(entraron).toContain(`e2e_${rol}`)
})
