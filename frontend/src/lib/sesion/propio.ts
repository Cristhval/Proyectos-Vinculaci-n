import { authApi } from '@/api/auth'
import { useAuthStore } from '@/store/authStore'
import { esErrorDeArranque, reintentar } from '@/lib/reintentar'
import type { ProveedorSesion } from './tipos'

/** Sesión emitida por auth-service (contraseña, reCAPTCHA y JWT propios). */
export const sesionPropia: ProveedorSesion = {
  requiereCaptcha: true,
  aceptaUsuario: true,

  async iniciar(credenciales) {
    // auth-service puede estar dormido (Render): se reintenta solo ante fallo
    // de red, timeout o 5xx de gateway (502/503/504). No se reintenta un 500
    // (el captcha podría haberse consumido) ni un 4xx (credenciales, 429).
    const { data } = await reintentar(() => authApi.login(credenciales), { reintentable: esErrorDeArranque })
    return data.data
  },

  async desdeServidor(respuesta) {
    if (!respuesta.access || !respuesta.refresh) throw new Error('auth-service no devolvió la sesión.')
    return { access: respuesta.access, refresh: respuesta.refresh }
  },

  async renovar() {
    const refresh = useAuthStore.getState().refreshToken
    if (!refresh) throw new Error('sin refresh')
    const { data } = await authApi.refresh(refresh)
    return data.data
  },

  async cerrar() {
    const refresh = useAuthStore.getState().refreshToken
    if (refresh) await authApi.logout(refresh)
  },
}
