/**
 * M1 · Integración del servicio de API de proyectos con el contrato del backend.
 * Se verifica la petición HTTP que sale (ruta, método, cuerpo, JWT) y cómo se lee la respuesta real.
 */
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { proyectosApi } from '@/api/proyectos'
import { useAuthStore } from '@/store/authStore'
import { API, servidor } from '../msw/servidor'
import { filaProyecto, pagina, respuestaApi } from '../msw/datos'
import { iniciarSesionComo } from '../utils'

describe('proyectosApi ↔ /api/v1/proyectos/', () => {
  it('IT-FE-08.1 list envía el JWT Bearer y los filtros, y lee la página de DRF', async () => {
    iniciarSesionComo('DOCENTE')
    let recibida: Request | undefined
    servidor.use(http.get(`${API}/proyectos/`, ({ request }) => {
      recibida = request
      return HttpResponse.json(pagina([filaProyecto()]))
    }))

    const { data } = await proyectosApi.list({ search: 'Huertos', estado: 'EN_EJECUCION', tipo: 'VINCULACION' })

    expect(recibida?.headers.get('Authorization')).toBe('Bearer token-de-prueba-DOCENTE')
    const params = new URL(recibida!.url).searchParams
    expect(Object.fromEntries(params)).toMatchObject({ search: 'Huertos', estado: 'EN_EJECUCION', tipo: 'VINCULACION' })
    expect(data.count).toBe(1)
    expect(data.results[0]).toMatchObject({ codigo: 'PRJ-00010', monitoreo_activo: false })
  })

  it('IT-FE-18.1 cambiarMonitoreo hace POST /proyectos/{id}/monitoreo/ con {activo}', async () => {
    iniciarSesionComo('DOCENTE')
    let cuerpo: unknown
    servidor.use(http.post(`${API}/proyectos/10/monitoreo/`, async ({ request }) => {
      cuerpo = await request.json()
      return HttpResponse.json(respuestaApi(true, 'Monitoreo ambiental activado.', { id: 10, monitoreo_activo: true }))
    }))

    const { data } = await proyectosApi.cambiarMonitoreo(10, true)

    expect(cuerpo).toEqual({ activo: true })
    expect(data).toEqual({ success: true, message: 'Monitoreo ambiental activado.', data: { id: 10, monitoreo_activo: true } })
  })

  it('IT-FE-18.2 un 403 del backend llega con su mensaje para mostrarlo al usuario', async () => {
    iniciarSesionComo('ESTUDIANTE')
    const mensaje = 'Solo el responsable del proyecto, un coordinador o un administrador pueden cambiar el monitoreo ambiental.'
    servidor.use(http.post(`${API}/proyectos/10/monitoreo/`, () => HttpResponse.json(respuestaApi(false, mensaje), { status: 403 })))

    await expect(proyectosApi.cambiarMonitoreo(10, true)).rejects.toMatchObject({
      response: { status: 403, data: { success: false, message: mensaje } },
    })
  })

  it('IT-FE-18.3 un 400 (proyecto en borrador) también conserva el mensaje del backend', async () => {
    iniciarSesionComo('DOCENTE')
    const mensaje = 'El monitoreo ambiental solo puede activarse en proyectos aprobados o en ejecución.'
    servidor.use(http.post(`${API}/proyectos/10/monitoreo/`, () => HttpResponse.json(respuestaApi(false, mensaje), { status: 400 })))

    await expect(proyectosApi.cambiarMonitoreo(10, true)).rejects.toMatchObject({ response: { status: 400, data: { message: mensaje } } })
  })

  it('IT-FE-AUTH.1 ante un 401 renueva el token en auth-service y repite la petición', async () => {
    iniciarSesionComo('DOCENTE')
    const tokens: (string | null)[] = []
    servidor.use(
      http.get(`${API}/proyectos/10/`, ({ request }) => {
        const token = request.headers.get('Authorization')
        tokens.push(token)
        if (token !== 'Bearer access-renovado') return HttpResponse.json({ detail: 'La sesión expiró.' }, { status: 401 })
        return HttpResponse.json(filaProyecto())
      }),
      http.post('*/api/auth/refresh/', () => HttpResponse.json(respuestaApi(true, 'ok', { access: 'access-renovado', refresh: 'refresh-nuevo' }))),
    )

    const { data } = await proyectosApi.get(10)

    expect(data.id).toBe(10)
    expect(tokens).toEqual(['Bearer token-de-prueba-DOCENTE', 'Bearer access-renovado'])
    expect(useAuthStore.getState().refreshToken).toBe('refresh-nuevo')
  })
})
