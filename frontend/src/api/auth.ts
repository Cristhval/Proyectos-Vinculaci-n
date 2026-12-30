import axios from 'axios'
import authClient from './authClient'
import { API, AUTH_BASE, type ProveedorSocial } from '@/config/api'
import type { ApiResult, LoginRequest, LoginResponse, RegistroRequest, SesionServidor } from '@/types/auth'

export const authApi = {
  login: (data: LoginRequest) =>
    authClient.post<ApiResult<LoginResponse>>(API.AUTH.LOGIN, data),

  registro: (data: RegistroRequest) =>
    authClient.post<ApiResult<{ email: string }>>(API.AUTH.REGISTRO, data),

  verificarDisponibilidad: (campo: 'email' | 'documento_identidad', valor: string) =>
    authClient.post<ApiResult<{ disponible: boolean; mensaje: string }>>(
      API.AUTH.DISPONIBILIDAD,
      { campo, valor },
    ),

  verificarEmail: (email: string, codigo: string) =>
    authClient.post<ApiResult<null>>(API.AUTH.VERIFICAR_EMAIL, { email, codigo }),

  reenviarVerificacion: (email: string) =>
    authClient.post<ApiResult<null>>(API.AUTH.REENVIAR_VERIFICAR_EMAIL, { email }),

  /** Sin interceptores: se usa desde el interceptor de 401 del cliente principal. */
  refresh: (refresh: string) =>
    axios.post<ApiResult<{ access: string; refresh: string }>>(`${AUTH_BASE}${API.AUTH.REFRESH}`, { refresh }),

  logout: (refresh: string) =>
    authClient.post(API.AUTH.LOGOUT, { refresh }),

  /** Anota en la auditoría un inicio de sesión hecho en Firebase. */
  registrarSesion: (access: string) =>
    axios.post(`${AUTH_BASE}${API.AUTH.SESION}`, null, { headers: { Authorization: `Bearer ${access}` }, timeout: 70000 }),

  proveedores: () =>
    authClient.get<ApiResult<string[]>>(API.AUTH.PROVEEDORES),

  registroSocial: (pase: string) =>
    authClient.get<ApiResult<{ email: string; nombre: string; proveedor: ProveedorSocial }>>(API.AUTH.REGISTRO_SOCIAL, { params: { pase } }),

  enviarRegistroSocial: (pase: string, rol_solicitado: string, motivo: string) =>
    authClient.post<ApiResult<{ id: number }>>(API.AUTH.REGISTRO_SOCIAL, { pase, rol_solicitado, motivo }),

  /** Registra la cédula propia (una sola vez). La respuesta permite renovar la sesión con ese dato. */
  registrarCedula: (documento_identidad: string) =>
    authClient.post<ApiResult<SesionServidor>>(API.AUTH.ME_DOCUMENTO, { documento_identidad }),

  canjear: (code: string) =>
    authClient.post<ApiResult<SesionServidor>>(API.AUTH.CANJEAR, { code }),

  solicitarRecuperacion: (email: string, captcha_token: string) =>
    authClient.post<ApiResult<null>>(API.AUTH.SOLICITAR, { email, captcha_token }),

  restablecer: (data: { uid: string; token: string; password: string; password2: string }) =>
    authClient.post<ApiResult<null>>(API.AUTH.RESTABLECER, data),
}

/** Extrae el mensaje legible de un error de auth-service o de la API. */
export function mensajeDeError(err: unknown, porDefecto = 'Error de conexión con el servidor'): string {
  const e = err as { response?: { status?: number; data?: { message?: string; detail?: string } } }
  const status = e?.response?.status
  if (status === 429) return 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.'
  return e?.response?.data?.message || e?.response?.data?.detail || porDefecto
}
