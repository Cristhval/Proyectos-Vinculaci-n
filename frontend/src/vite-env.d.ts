/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_AUTH_URL?: string
  readonly VITE_RECAPTCHA_SITE_KEY?: string
  /** "firebase" usa Firebase Authentication; vacío o "propio", auth-service. */
  readonly VITE_AUTH_PROVEEDOR?: string
  /** Configuración web de Firebase: es pública, no son secretos. */
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  /** Solo en desarrollo: URL del emulador, p. ej. http://127.0.0.1:9099 */
  readonly VITE_FIREBASE_EMULADOR?: string
  /** "true" muestra el botón "Rellenar IA" (solo ADMIN) en el formulario de proyectos. */
  readonly VITE_HABILITAR_RELLENO_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
