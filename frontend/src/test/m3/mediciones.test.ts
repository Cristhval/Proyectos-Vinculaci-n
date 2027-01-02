import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, expect, test, vi } from 'vitest'

const IOT = 'https://iot.prueba/api/v1/dispositivos/5/mediciones/'
const pagina = { count: 0, next: null, previous: null, results: [] }

/** Carga el módulo de nuevo (sin pases guardados) con todas las peticiones respondidas por `responder`. */
async function preparar(responder: (c: InternalAxiosRequestConfig) => [number, unknown]) {
  vi.resetModules()
  const peticiones: InternalAxiosRequestConfig[] = []
  axios.defaults.adapter = async (config) => {
    peticiones.push(config)
    const [status, data] = responder(config)
    const respuesta = { status, data, config, headers: {}, statusText: '' } as AxiosResponse
    if (status >= 400) throw new AxiosError('error', undefined, config, null, respuesta)
    return respuesta
  }
  const { useAuthStore } = await import('@/store/authStore')
  useAuthStore.setState({ accessToken: 'token-de-sesion' })
  const { consultarMediciones } = await import('@/api/mediciones')
  return { consultarMediciones, peticiones }
}

const acceso = (url: string | null, token: string | null = 'pase') => ({ success: true, message: '', data: { url, token, vigencia: 900 } })
const pideAcceso = (c: InternalAxiosRequestConfig) => Boolean(c.url?.endsWith('/acceso/'))

beforeEach(() => vi.useRealTimers())

test('lee del servicio IoT con su pase, sin enviarle la sesión, y reutiliza el pase', async () => {
  const { consultarMediciones, peticiones } = await preparar((c) => [200, pideAcceso(c) ? acceso(IOT) : pagina])
  await Promise.all([consultarMediciones(5, { page: 1 }), consultarMediciones(5)])
  await consultarMediciones(5)
  expect(peticiones.filter(pideAcceso)).toHaveLength(1)
  const alServicio = peticiones.filter((c) => c.url === IOT)
  expect(alServicio).toHaveLength(3)
  expect(alServicio.map((c) => c.headers.Authorization)).toEqual(Array(3).fill('Bearer pase'))
})

test('sin servicio IoT sigue leyendo de la API de proyectos', async () => {
  const { consultarMediciones, peticiones } = await preparar((c) => [200, pideAcceso(c) ? acceso(null, null) : pagina])
  await consultarMediciones(5)
  expect(peticiones[1]!.url).toBe('/dispositivos/5/mediciones/')
  expect(peticiones[1]!.headers.Authorization).toBe('Bearer token-de-sesion')
})

test('con una API anterior, sin la ruta de acceso, lee de la API de proyectos', async () => {
  const { consultarMediciones, peticiones } = await preparar((c) => (pideAcceso(c) ? [404, {}] : [200, pagina]))
  await consultarMediciones(5)
  expect(peticiones[1]!.url).toBe('/dispositivos/5/mediciones/')
})

test('si el pase venció pide otro una sola vez', async () => {
  let pases = 0
  const { consultarMediciones, peticiones } = await preparar((c) => {
    if (pideAcceso(c)) return [200, acceso(IOT, `pase-${++pases}`)]
    return c.headers.Authorization === 'Bearer pase-2' ? [200, pagina] : [401, {}]
  })
  await consultarMediciones(5)
  expect(peticiones).toHaveLength(4)

  const siempre401 = await preparar((c) => (pideAcceso(c) ? [200, acceso(IOT)] : [401, {}]))
  await expect(siempre401.consultarMediciones(5)).rejects.toThrow()
  expect(siempre401.peticiones).toHaveLength(4)
})
