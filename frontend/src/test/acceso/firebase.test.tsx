/** Sesión con Firebase: SDK real contra respuestas simuladas de sus servicios (MSW). */
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from '@/features/auth/LoginPage'
import { proyectosApi } from '@/api/proyectos'
import { proveedorSesion } from '@/lib/sesion'
import { useAuthStore } from '@/store/authStore'
import { servidor } from '../msw/servidor'
import { filaProyecto, usuario } from '../msw/datos'
import { renderEnRuta } from '../utils'

// Expresión regular: en una ruta de MSW, «:lookup» sería un parámetro y no parte de la dirección.
const accion = (nombre: string) => new RegExp(`^https://identitytoolkit\\.googleapis\\.com/v1/accounts:${nombre}`)
const TOKENS = 'https://securetoken.googleapis.com/v1/token'

function idToken(marca: string) {
  const parte = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
  const ahora = Math.floor(Date.now() / 1000)
  return `${parte({ alg: 'RS256' })}.${parte({ sub: '7', iat: ahora, exp: ahora + 3600, marca })}.firma`
}

const errorFirebase = (message: string) =>
  HttpResponse.json({ error: { code: 400, message } }, { status: 400 })

function firebaseResponde(alEntrar?: (cuerpo: Record<string, unknown>) => void) {
  const entrada = async ({ request }: { request: Request }) => {
    alEntrar?.(await request.json() as Record<string, unknown>)
    return HttpResponse.json({ localId: '7', idToken: idToken('inicial'), refreshToken: 'renovacion', expiresIn: '3600' })
  }
  servidor.use(
    http.post(accion('signInWithPassword'), entrada),
    http.post(accion('signInWithCustomToken'), entrada),
    http.post(accion('lookup'), () => HttpResponse.json({ users: [{ localId: '7', email: 'ana@unl.edu.ec', providerUserInfo: [] }] })),
    http.post(TOKENS, () => HttpResponse.json({
      id_token: idToken('renovado'), access_token: idToken('renovado'), refresh_token: 'renovacion-2', expires_in: '3600', user_id: '7',
    })),
  )
}

beforeEach(() => {
  vi.stubEnv('VITE_AUTH_PROVEEDOR', 'firebase')
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'clave-web-de-prueba')
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'vinculacion-pruebas')
  servidor.use(http.get('*/salud/', () => HttpResponse.json({ ok: true })))
  servidor.use(http.post('*/api/auth/sesion/', () => HttpResponse.json({ success: true, message: '', data: null })))
  servidor.use(http.get('*/social/proveedores/', () => HttpResponse.json({ success: true, message: '', data: [] })))
})

afterEach(async () => {
  await proveedorSesion().cerrar()
  vi.unstubAllEnvs()
})

async function llenarYEntrar(correo: string, clave = 'Clave.Segura1') {
  renderEnRuta(<LoginPage />, { ruta: '/login', patron: '/login' })
  await userEvent.type(screen.getByLabelText('Correo institucional'), correo)
  await userEvent.type(screen.getByLabelText('Contraseña'), clave)
  await userEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))
}

describe('Inicio de sesión con Firebase', () => {
  it('envía la contraseña a Firebase y el token a la API, sin captcha', async () => {
    const cuerpos: Record<string, unknown>[] = []
    let autorizacion: string | null = null
    let auditoria = 0
    firebaseResponde((c) => cuerpos.push(c))
    servidor.use(
      http.get('*/usuarios/me/', ({ request }) => {
        autorizacion = request.headers.get('Authorization')
        return HttpResponse.json({ success: true, message: '', data: usuario('DOCENTE') })
      }),
      http.post('*/api/auth/sesion/', () => { auditoria += 1; return HttpResponse.json({ success: true, message: '', data: null }) }),
    )

    await llenarYEntrar('Ana@unl.edu.ec')

    expect(await screen.findByText('otra-pantalla')).toBeInTheDocument()
    expect(cuerpos[0]).toMatchObject({ email: 'ana@unl.edu.ec', password: 'Clave.Segura1' })
    expect(autorizacion).toBe(`Bearer ${useAuthStore.getState().accessToken}`)
    expect(useAuthStore.getState().user?.rol).toBe('DOCENTE')
    await waitFor(() => expect(auditoria).toBe(1))
  })

  it.each([
    ['INVALID_LOGIN_CREDENTIALS', 'Correo o contraseña incorrectos.'],
    ['USER_DISABLED', /no está habilitada/],
    ['TOO_MANY_ATTEMPTS_TRY_LATER', /Demasiados intentos/],
  ])('explica el error %s', async (codigo, mensaje) => {
    servidor.use(http.post(accion('signInWithPassword'), () => errorFirebase(codigo)))
    await llenarYEntrar('ana@unl.edu.ec')
    expect(await screen.findByText(mensaje)).toBeInTheDocument()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('pide el correo si se escribe un nombre de usuario', async () => {
    await llenarYEntrar('ana')
    expect(await screen.findByText(/Escribe tu correo institucional completo/)).toBeInTheDocument()
  })
})

describe('Sesión abierta con Firebase', () => {
  it('ante un 401 renueva el token con Firebase y repite la petición', async () => {
    firebaseResponde()
    const inicial = await proveedorSesion().iniciar({ usuario: 'ana@unl.edu.ec', password: 'x', captcha_token: '' })
    useAuthStore.getState().setTokens(inicial.access, inicial.refresh)
    const recibidos: (string | null)[] = []
    servidor.use(http.get('*/proyectos/10/', ({ request }) => {
      recibidos.push(request.headers.get('Authorization'))
      return recibidos.length === 1
        ? HttpResponse.json({ detail: 'La sesión expiró.' }, { status: 401 })
        : HttpResponse.json(filaProyecto())
    }))

    await proyectosApi.get(10)

    expect(recibidos[0]).toBe(`Bearer ${inicial.access}`)
    expect(recibidos[1]).not.toBe(recibidos[0])
    expect(recibidos[1]).toBe(`Bearer ${useAuthStore.getState().accessToken}`)
  })

  it('el acceso social abre la sesión con el pase que entrega auth-service', async () => {
    const cuerpos: Record<string, unknown>[] = []
    firebaseResponde((c) => cuerpos.push(c))
    const { access } = await proveedorSesion().desdeServidor({ firebase_token: 'pase-7', user: {} as never })
    expect(cuerpos[0]).toMatchObject({ token: 'pase-7' })
    expect(access).toContain('.')
  })

  it('al cerrar sesión ya no se puede renovar', async () => {
    firebaseResponde()
    await proveedorSesion().iniciar({ usuario: 'ana@unl.edu.ec', password: 'x', captcha_token: '' })
    await proveedorSesion().cerrar()
    await expect(proveedorSesion().renovar()).rejects.toThrow()
  })
})
