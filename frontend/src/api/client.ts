import axios from 'axios'
import { useAuthStore } from '@/store/authStore'
import { API_BASE } from '@/config/api'
import { proveedorSesion } from '@/lib/sesion'

const client = axios.create({
  baseURL: API_BASE,
  timeout: 70000,
})

client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Dejamos que axios/browser manejen el Content-Type automáticamente
  // (application/json para objetos, multipart/form-data para FormData)
  return config
})

/**
 * Si varias peticiones reciben 401 a la vez, todas deben esperar la MISMA renovación:
 * auth-service rota el refresh token y con el viejo solo se puede renovar una vez.
 */
let renovacionEnCurso: Promise<string> | null = null

function renovarAcceso(): Promise<string> {
  if (!renovacionEnCurso) {
    renovacionEnCurso = proveedorSesion().renovar()
      .then(({ access, refresh }) => {
        useAuthStore.getState().setTokens(access, refresh)
        return access
      })
      .finally(() => {
        renovacionEnCurso = null
      })
  }
  return renovacionEnCurso
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      try {
        const access = await renovarAcceso()
        originalRequest.headers.Authorization = `Bearer ${access}`
        return client(originalRequest)
      } catch {
        await proveedorSesion().cerrar().catch(() => undefined)
        useAuthStore.getState().logout()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

export default client
