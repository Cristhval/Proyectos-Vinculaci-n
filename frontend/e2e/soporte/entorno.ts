import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const AUTH = 'http://127.0.0.1:8001/api/auth'
export const API = 'http://127.0.0.1:8000/api/v1'
export const ROLES = ['ADMIN', 'COORDINADOR', 'DOCENTE', 'ESTUDIANTE', 'DIRECTIVO'] as const
export type Rol = (typeof ROLES)[number]

export interface Sesion {
  rol: Rol
  access: string
  refresh: string
  user: { id: number; rol: Rol; [campo: string]: unknown }
}

export function sesion(rol: Rol): Sesion {
  const sesiones = JSON.parse(readFileSync(path.join(__dirname, '..', '.tmp', 'sesiones.json'), 'utf8'))
  return sesiones[rol]
}

/** Deja la sesión en localStorage igual que el login real (store `auth-storage` de zustand). */
export async function entrarComo(page: Page, rol: Rol) {
  const s = sesion(rol)
  await page.addInitScript((estado) => {
    window.localStorage.setItem('auth-storage', JSON.stringify({ state: estado, version: 0 }))
  }, { accessToken: s.access, refreshToken: s.refresh, user: s.user, isAuthenticated: true })
  return s
}

/** Llamada directa a la API con el token del rol: prepara datos sin pasar por la interfaz. */
export async function api<T = any>(rol: Rol, metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const respuesta = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${sesion(rol).access}`, 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  const texto = await respuesta.text()
  const datos = texto ? JSON.parse(texto) : null
  if (!respuesta.ok) throw new Error(`${metodo} ${ruta} → ${respuesta.status}: ${texto}`)
  return datos as T
}

/** Proyecto del docente E2E creado por API en el estado pedido (siguiendo el flujo real de estados). */
export async function proyectoEnEstado(
  titulo: string,
  estado: 'BORRADOR' | 'EN_REVISION' | 'APROBADO' | 'EN_EJECUCION',
): Promise<{ id: number; codigo: string }> {
  const docente = sesion('DOCENTE').user
  const proyecto = await api('DOCENTE', 'POST', '/proyectos/', {
    titulo, tipo: 'VINCULACION', prioridad: 'MEDIA', responsable_id: docente.id,
    resumen: 'Proyecto creado por las pruebas de aceptación del Módulo 1.',
    fecha_inicio: '2026-12-01', fecha_fin_planificada: '2027-06-30',
  })
  const pasos: [string, 'DOCENTE' | 'COORDINADOR'][] = []
  if (estado !== 'BORRADOR') pasos.push(['enviar-revision', 'DOCENTE'])
  if (estado === 'APROBADO' || estado === 'EN_EJECUCION') pasos.push(['aprobar', 'COORDINADOR'])
  if (estado === 'EN_EJECUCION') pasos.push(['iniciar-ejecucion', 'DOCENTE'])
  for (const [accion, rol] of pasos) await api(rol, 'POST', `/proyectos/${proyecto.id}/${accion}/`, {})
  return { id: proyecto.id, codigo: proyecto.codigo }
}
