import type { Auth, User } from 'firebase/auth'
import { authApi } from '@/api/auth'
import type { ProveedorSesion, TokensSesion } from './tipos'

const MENSAJES: Record<string, string> = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/invalid-email': 'Escribe tu correo institucional completo.',
  'auth/user-disabled': 'Tu cuenta no está habilitada. Si pediste acceso, espera la respuesta del administrador en tu correo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos o restablece tu contraseña.',
  'auth/network-request-failed': 'No hay conexión con el servicio de acceso. Revisa tu internet e inténtalo de nuevo.',
}

function traducir(err: unknown): Error {
  const codigo = (err as { code?: string })?.code ?? ''
  return new Error(MENSAJES[codigo] ?? 'No se pudo iniciar sesión. Inténtalo de nuevo.')
}

let conexion: Promise<{ auth: Auth; sdk: typeof import('firebase/auth') }> | null = null

/** El SDK se descarga la primera vez que hace falta: la portada no carga su peso. */
function conectar() {
  conexion ??= (async () => {
    const [{ initializeApp }, sdk] = await Promise.all([import('firebase/app'), import('firebase/auth')])
    const app = initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    })
    const auth = sdk.initializeAuth(app, {
      persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence],
    })
    const emulador = import.meta.env.VITE_FIREBASE_EMULADOR
    if (import.meta.env.DEV && emulador) sdk.connectAuthEmulator(auth, emulador, { disableWarnings: true })
    return { auth, sdk }
  })().catch((err) => {
    conexion = null // un fallo de red al descargar el SDK no debe impedir reintentar
    throw err
  })
  return conexion
}

async function tokensDe(usuario: User, forzar = false): Promise<TokensSesion> {
  return { access: await usuario.getIdToken(forzar), refresh: '' }
}

/** Sesión de Firebase Authentication: la contraseña va del navegador a Google, nunca a nuestros servidores. */
export const sesionFirebase: ProveedorSesion = {
  requiereCaptcha: false,
  aceptaUsuario: false,

  async iniciar({ usuario, password }) {
    try {
      const { auth, sdk } = await conectar()
      const { user } = await sdk.signInWithEmailAndPassword(auth, usuario, password)
      const tokens = await tokensDe(user)
      // Solo alimenta la auditoría: si auth-service está dormido, el acceso no espera.
      void authApi.registrarSesion(tokens.access).catch(() => undefined)
      return tokens
    } catch (err) {
      throw traducir(err)
    }
  },

  async desdeServidor({ firebase_token }) {
    if (!firebase_token) return sesionFirebase.renovar() // cambió un dato que viaja en el token
    const { auth, sdk } = await conectar()
    const { user } = await sdk.signInWithCustomToken(auth, firebase_token)
    return tokensDe(user)
  },

  async renovar() {
    const { auth } = await conectar()
    await auth.authStateReady()
    if (!auth.currentUser) throw new Error('No hay una sesión de Firebase abierta.')
    return tokensDe(auth.currentUser, true)
  },

  async cerrar() {
    const { auth, sdk } = await conectar()
    await sdk.signOut(auth)
  },
}
