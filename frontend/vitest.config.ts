import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

/**
 * Pruebas de integración del frontend (M1): Vitest + React Testing Library + MSW.
 * Reutiliza la configuración de Vite (alias `@`), así que se prueban los mismos módulos que se publican.
 * Las pruebas de aceptación de Playwright viven en `e2e/` y se ejecutan aparte (`npm run test:e2e`).
 */
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      testTimeout: 15000,
    },
  }),
)
