import { sesionFirebase } from './firebase'
import { sesionPropia } from './propio'
import type { ProveedorSesion } from './tipos'

/** Proveedor de sesión activo según VITE_AUTH_PROVEEDOR: "firebase" o, por defecto, el propio. */
export function proveedorSesion(): ProveedorSesion {
  return import.meta.env.VITE_AUTH_PROVEEDOR === 'firebase' ? sesionFirebase : sesionPropia
}
