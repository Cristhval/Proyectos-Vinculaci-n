import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { servidor } from './msw/servidor'
import { useAuthStore } from '@/store/authStore'

// APIs del navegador que jsdom no trae y que usan algunas pantallas.
class ObservadorVacio {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}
globalThis.IntersectionObserver ??= ObservadorVacio as unknown as typeof IntersectionObserver
globalThis.ResizeObserver ??= ObservadorVacio as unknown as typeof ResizeObserver
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
Element.prototype.scrollIntoView ??= vi.fn()
window.matchMedia ??= ((query: string) => ({
  matches: false, media: query, onchange: null,
  addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
})) as unknown as typeof window.matchMedia

// Toda petición que no tenga un manejador MSW hace fallar la prueba: así no se esconde ninguna llamada.
beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  servidor.resetHandlers()
  useAuthStore.getState().logout()
  localStorage.clear()
})
afterAll(() => servidor.close())
