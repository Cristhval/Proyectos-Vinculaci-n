import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { mensajeDeError } from '@/api/auth'
import { usuariosApi } from '@/api/usuarios'
import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '@/store/authStore'
import type { LoginRequest } from '@/types/auth'
import { proveedorSesion } from '@/lib/sesion'
import type { TokensSesion } from '@/lib/sesion/tipos'
import { DASHBOARD_BY_ROLE } from '@/lib/roles'
import { reintentar, esErrorDeArranque } from '@/lib/reintentar'

export { DASHBOARD_BY_ROLE } from '@/lib/roles'

export function useAuth() {
  const navigate = useNavigate()
  // Solo los campos que usa el hook: sin selector, cada renovación del token (accessToken)
  // volvía a renderizar todos los componentes que usan useAuth (layout, menú, etc.).
  const { setTokens, setUser, logout: clearAuth, user, isAuthenticated } = useAuthStore(
    useShallow((s) => ({ setTokens: s.setTokens, setUser: s.setUser, logout: s.logout, user: s.user, isAuthenticated: s.isAuthenticated })),
  )

  /**
   * Guarda los tokens del proveedor de sesión y carga el perfil académico desde la API principal
   * (que en ese mismo momento sincroniza su copia local del usuario).
   */
  const loginConTokens = useCallback(async (tokens: TokensSesion) => {
    setTokens(tokens.access, tokens.refresh)
    try {
      // La API puede estar despertando (Render): con Firebase es el primer servicio propio que se llama.
      const { data } = await reintentar(() => usuariosApi.me(), { reintentable: esErrorDeArranque })
      setUser(data.data)
      const nombre = data.data.user_first_name || data.data.user_username
      toast.success(`Bienvenido/a, ${nombre}`)
      navigate(DASHBOARD_BY_ROLE[data.data.rol] || '/estudiante/dashboard', { replace: true })
    } catch (err) {
      await proveedorSesion().cerrar().catch(() => undefined)
      clearAuth()
      throw new Error(mensajeDeError(err, 'No se pudo cargar tu perfil. Verifica que la API principal esté en línea.'))
    }
  }, [setTokens, setUser, clearAuth, navigate])

  /** Devuelve null si entra; si falla, el mensaje para mostrar en el formulario. */
  const login = useCallback(async (credentials: LoginRequest): Promise<string | null> => {
    try {
      await loginConTokens(await proveedorSesion().iniciar(credentials))
      return null
    } catch (err) {
      if (err instanceof Error && !('response' in err)) return err.message
      return mensajeDeError(err)
    }
  }, [loginConTokens])

  const logout = useCallback(async () => {
    // Si el proveedor no responde, igual se cierra la sesión local.
    await proveedorSesion().cerrar().catch(() => undefined)
    clearAuth()
    navigate('/login')
    toast.success('Sesión cerrada correctamente')
  }, [clearAuth, navigate])

  return { login, loginConTokens, logout, user, isAuthenticated }
}
