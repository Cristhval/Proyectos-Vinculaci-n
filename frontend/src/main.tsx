import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import type { CSSProperties } from 'react'
import App from './App'
import './index.css'

/**
 * Avisos (toasts) de todo el sistema: bloque sólido de color con texto blanco.
 * Strategy: cada tipo de aviso solo cambia el color de fondo sobre una base común.
 */
const BASE: CSSProperties = {
  color: '#FFFFFF',
  border: 'none',
  borderRadius: '4px',
  padding: '10px 14px',
  fontSize: '14px',
  fontWeight: 500,
  maxWidth: '420px',
  boxShadow: '0 12px 32px -12px rgba(13, 22, 40, 0.35)',
  zIndex: 100000,
}

const aviso = (fondo: string) => ({
  style: { ...BASE, background: fondo },
  iconTheme: { primary: '#FFFFFF', secondary: fondo },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-center"
        gutter={8}
        containerStyle={{ zIndex: 100000 }}
        toastOptions={{
          duration: 4000,
          // Avisos sin tipo (toast('...')): azul marino del sistema.
          style: { ...BASE, background: '#14213A' },
          success: aviso('#16A34A'),
          error: aviso('#DC2626'),
          loading: aviso('#14213A'),
        }}
      />
    </BrowserRouter>
  </React.StrictMode>,
)
