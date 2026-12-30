/**
 * Inicia sesión una vez por rol contra auth-service (mismo endpoint que el formulario de login)
 * y sincroniza el perfil en la API llamando a /usuarios/me/, como hace el frontend al entrar.
 * Guarda las sesiones en e2e/.tmp/sesiones.json para que cada escenario entre con su rol.
 *
 * Se inicia sesión por API y no con el formulario porque el login exige marcar el reCAPTCHA de
 * Google, que no se puede automatizar; el login con formulario es HU-01 (fuera del M1).
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUTH, API, ROLES, type Rol, type Sesion } from './soporte/entorno'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

async function iniciarSesion(rol: Rol): Promise<Sesion> {
  const login = await fetch(`${AUTH}/login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // En local (DEBUG) auth-service no verifica el captcha con Google.
    body: JSON.stringify({ usuario: `e2e_${rol.toLowerCase()}`, password: process.env.E2E_PASSWORD, captcha_token: 'e2e' }),
  })
  const cuerpo = await login.json()
  if (!login.ok) throw new Error(`Login E2E de ${rol} falló (${login.status}): ${JSON.stringify(cuerpo)}`)
  const { access, refresh } = cuerpo.data

  const me = await fetch(`${API}/usuarios/me/`, { headers: { Authorization: `Bearer ${access}` } })
  const perfil = await me.json()
  if (!me.ok) throw new Error(`/usuarios/me/ de ${rol} falló (${me.status}): ${JSON.stringify(perfil)}`)
  return { rol, access, refresh, user: perfil.data }
}

export default async function globalSetup() {
  const sesiones: Partial<Record<Rol, Sesion>> = {}
  for (const rol of ROLES) sesiones[rol] = await iniciarSesion(rol)
  writeFileSync(path.join(__dirname, '.tmp', 'sesiones.json'), JSON.stringify(sesiones, null, 2))
}
