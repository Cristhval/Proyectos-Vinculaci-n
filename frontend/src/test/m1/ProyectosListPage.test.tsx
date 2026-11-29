/** M1 · HU-08: pantalla "Listado de proyectos" contra la API simulada con MSW. */
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProyectosListPage from '@/features/proyectos/ProyectosListPage'
import { API, servidor } from '../msw/servidor'
import { filaProyecto, pagina } from '../msw/datos'
import { iniciarSesionComo, renderEnRuta } from '../utils'
import type { RolUsuario } from '@/types/usuarios'

const HUERTOS = filaProyecto()
const AGUA = filaProyecto({ id: 11, codigo: 'PRJ-00011', titulo: 'Agua segura para Taquil', tipo: 'INVESTIGACION', monitoreo_activo: true })

/** Simula el filtrado del backend (SearchFilter + filterset) y guarda cada consulta. */
function backendDeListado() {
  const consultas: URLSearchParams[] = []
  servidor.use(http.get(`${API}/proyectos/`, ({ request }) => {
    const params = new URL(request.url).searchParams
    consultas.push(params)
    const texto = (params.get('search') || '').toLowerCase()
    const filas = [HUERTOS, AGUA].filter((p) =>
      (!texto || p.titulo.toLowerCase().includes(texto) || p.codigo.toLowerCase().includes(texto))
      && (!params.get('estado') || p.estado === params.get('estado'))
      && (!params.get('tipo') || p.tipo === params.get('tipo')))
    return HttpResponse.json(pagina(filas))
  }))
  return consultas
}

function abrirComo(rol: RolUsuario) {
  iniciarSesionComo(rol)
  const ruta = `/${rol.toLowerCase()}/proyectos`
  return renderEnRuta(<ProyectosListPage />, { ruta, patron: ruta })
}

describe('HU-08 Listado de proyectos', () => {
  it('IT-FE-08.2 muestra código, título, responsable y fechas de cada proyecto', async () => {
    backendDeListado()
    abrirComo('COORDINADOR')

    const fila = (await screen.findByText('Huertos urbanos comunitarios')).closest('tr')!
    expect(within(fila).getByText('PRJ-00010')).toBeInTheDocument()
    expect(within(fila).getByText('Docente Prueba')).toBeInTheDocument()
    expect(screen.getByText('Agua segura para Taquil')).toBeInTheDocument()
  })

  it('IT-FE-08.3 buscar por título manda ?search= al backend y deja solo las coincidencias', async () => {
    const consultas = backendDeListado()
    const usuario = userEvent.setup()
    abrirComo('COORDINADOR')
    await screen.findByText('Huertos urbanos comunitarios')

    await usuario.type(screen.getByPlaceholderText('Título o código...'), 'agua')
    await usuario.click(screen.getByRole('button', { name: /buscar/i }))

    expect(await screen.findByText('Agua segura para Taquil')).toBeInTheDocument()
    expect(screen.queryByText('Huertos urbanos comunitarios')).not.toBeInTheDocument()
    expect(consultas.some((p) => p.get('search') === 'agua')).toBe(true)
  })

  it('IT-FE-08.4 "Nuevo proyecto" lo ven Docente y Admin, no Estudiante ni Coordinador', async () => {
    for (const [rol, visible] of [['DOCENTE', true], ['ADMIN', true], ['ESTUDIANTE', false], ['COORDINADOR', false]] as const) {
      backendDeListado()
      const { unmount } = abrirComo(rol)
      await screen.findByText('Huertos urbanos comunitarios')
      expect(screen.queryAllByRole('button', { name: /nuevo proyecto/i }).length > 0, rol).toBe(visible)
      unmount()
    }
  })

  it('IT-FE-08.5 si el backend falla se avisa con "Error al cargar proyectos"', async () => {
    servidor.use(http.get(`${API}/proyectos/`, () => HttpResponse.json({ detail: 'error' }, { status: 500 })))
    abrirComo('DOCENTE')
    expect(await screen.findByText('Error al cargar proyectos')).toBeInTheDocument()
  })

  // BUG-20: la tabla no muestra el indicador de monitoreo ambiental ON/OFF ni permite filtrarlo (HU-08).
  it.fails('IT-FE-08.6 cada fila muestra el indicador de monitoreo ON u OFF', async () => {
    backendDeListado()
    abrirComo('COORDINADOR')
    const filaAgua = (await screen.findByText('Agua segura para Taquil')).closest('tr')!
    expect(within(filaAgua).getByText(/monitoreo.*on|^on$/i)).toBeInTheDocument()
  })
})
