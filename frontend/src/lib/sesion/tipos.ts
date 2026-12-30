import type { LoginRequest, SesionServidor } from '@/types/auth'

export interface TokensSesion {
  access: string
  /** Vacío con Firebase: su SDK guarda y rota el token de renovación. */
  refresh: string
}

/** Quién inicia, renueva y cierra la sesión (patrón Strategy). Las pantallas no conocen al proveedor. */
export interface ProveedorSesion {
  /** El formulario de login muestra reCAPTCHA. */
  readonly requiereCaptcha: boolean
  /** Se puede entrar con el nombre de usuario, además del correo. */
  readonly aceptaUsuario: boolean
  iniciar(credenciales: LoginRequest): Promise<TokensSesion>
  /** Abre o actualiza la sesión con lo que respondió auth-service (acceso social, cédula). */
  desdeServidor(respuesta: SesionServidor): Promise<TokensSesion>
  renovar(): Promise<TokensSesion>
  cerrar(): Promise<void>
}
