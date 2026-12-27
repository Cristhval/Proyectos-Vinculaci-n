import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import type { RolUsuario } from '@/types/usuarios'
import { usuario } from './msw/datos'

/** Sesión como la deja el login: token en el store y el perfil del usuario. */
export function iniciarSesionComo(rol: RolUsuario, id?: number) {
  const perfil = usuario(rol, id)
  useAuthStore.getState().setTokens(`token-de-prueba-${rol}`, 'refresh-de-prueba')
  useAuthStore.getState().setUser(perfil)
  return perfil
}

/** Renderiza una pantalla dentro del router, con la URL y el patrón de ruta reales. */
export function renderEnRuta(ui: ReactElement, { ruta, patron }: { ruta: string; patron: string }) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Toaster />
      <Routes>
        <Route path={patron} element={ui} />
        <Route path="*" element={<div>otra-pantalla</div>} />
      </Routes>
    </MemoryRouter>,
  )
}
