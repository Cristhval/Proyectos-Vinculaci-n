/** M1 · HU-10, HU-12 y HU-18: pantalla "Detalle de proyecto" contra la API simulada con MSW. */
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProyectoDetailPage from '@/features/proyectos/ProyectoDetailPage'
import { API, servidor } from '../msw/servidor'
import { detalleProyecto, respuestaApi } from '../msw/datos'
import { iniciarSesionComo, renderEnRuta } from '../utils'
import type { RolUsuario } from '@/types/usuarios'

const BOTON_MONITOREO = /monitoreo ambiental/i

/** Backend del detalle con estado en memoria: los POST cambian lo que devuelve el siguiente GET. */
function backendDeDetalle(inicial: Record<string, unknown> = {}) {
  let proyecto = detalleProyecto(inicial)
  const llamadas: string[] = []
  servidor.use(
    http.get(`${API}/proyectos/10/`, () => HttpResponse.json(proyecto)),
    http.post(`${API}/proyectos/10/aprobar/`, () => {
      llamadas.push('aprobar')
      proyecto = { ...proyecto, estado: 'APROBADO' }
      return HttpResponse.json(respuestaApi(true, 'Proyecto aprobado.', proyecto))
    }),
    http.post(`${API}/proyectos/10/monitoreo/`, async ({ request }) => {
      const { activo } = (await request.json()) as { activo: boolean }
      llamadas.push(`monitoreo:${activo}`)
      proyecto = { ...proyecto, monitoreo_activo: activo }
      return HttpResponse.json(respuestaApi(true, activo ? 'Monitoreo ambiental activado.' : 'Monitoreo ambiental desactivado.', { id: 10, monitoreo_activo: activo }))
    }),
  )
  return llamadas
}

function abrirComo(rol: RolUsuario, id?: number) {
  iniciarSesionComo(rol, id)
  const base = `/${rol.toLowerCase()}/proyectos`
  return renderEnRuta(<ProyectoDetailPage />, { ruta: `${base}/10`, patron: `${base}/:id` })
}

describe('HU-10 Detalle del proyecto', () => {
  it('IT-FE-10.1 encabezado con título, código y responsable, y las pestañas de la ficha', async () => {
    backendDeDetalle()
    abrirComo('ESTUDIANTE')

    expect(await screen.findByRole('heading', { level: 1, name: 'Huertos urbanos comunitarios' })).toBeInTheDocument()
    expect(screen.getAllByText('PRJ-00010').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Docente Prueba/).length).toBeGreaterThan(0)
    for (const pestana of ['Información', 'Actividades', 'Participantes', 'Informes', 'Historial']) {
      expect(screen.getByRole('tab', { name: new RegExp(pestana, 'i') })).toBeInTheDocument()
    }
  })

  it('IT-FE-10.2 si el proyecto no carga se avisa con "Error al cargar el proyecto"', async () => {
    servidor.use(http.get(`${API}/proyectos/10/`, () => HttpResponse.json({ detail: 'No encontrado.' }, { status: 404 })))
    abrirComo('DOCENTE')
    expect(await screen.findByText('Error al cargar el proyecto')).toBeInTheDocument()
  })

  it('IT-FE-10.3 el responsable ve "Enviar a revisión" y "Editar" en borrador; el estudiante no', async () => {
    backendDeDetalle({ estado: 'BORRADOR' })
    const { unmount } = abrirComo('DOCENTE')
    expect(await screen.findByRole('button', { name: /enviar a revisión/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /editar proyecto/i })).toBeInTheDocument()
    unmount()

    backendDeDetalle({ estado: 'BORRADOR' })
    abrirComo('ESTUDIANTE')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /enviar a revisión/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /editar proyecto/i })).not.toBeInTheDocument()
  })
})

describe('HU-12 Revisión del proyecto', () => {
  it('IT-FE-12.1 el coordinador aprueba un proyecto En revisión y se confirma el cambio', async () => {
    const llamadas = backendDeDetalle({ estado: 'EN_REVISION' })
    const usuario = userEvent.setup()
    abrirComo('COORDINADOR')

    await usuario.click(await screen.findByRole('button', { name: /^aprobar$/i }))
    await usuario.click(await screen.findByRole('button', { name: /aprobar proyecto/i }))

    await waitFor(() => expect(llamadas).toContain('aprobar'))
    expect(await screen.findByText('Proyecto aprobado correctamente')).toBeInTheDocument()
  })

  it('IT-FE-12.2 el docente responsable no ve "Aprobar" ni "Rechazar"', async () => {
    backendDeDetalle({ estado: 'EN_REVISION' })
    abrirComo('DOCENTE')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: /^aprobar$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^rechazar$/i })).not.toBeInTheDocument()
  })
})

describe('HU-18 Monitoreo ambiental ON/OFF', () => {
  it('IT-FE-18.4 con OFF, la pestaña Dispositivos explica que el monitoreo está desactivado', async () => {
    backendDeDetalle({ estado: 'APROBADO', monitoreo_activo: false })
    const usuario = userEvent.setup()
    abrirComo('DOCENTE')

    await usuario.click(await screen.findByRole('tab', { name: /dispositivos/i }))
    expect(await screen.findByText('Este proyecto no tiene el monitoreo ambiental activo.')).toBeInTheDocument()
  })

  it('IT-FE-18.5 el estudiante y el directivo no ven el botón ON/OFF', async () => {
    for (const rol of ['ESTUDIANTE', 'DIRECTIVO'] as const) {
      backendDeDetalle({ estado: 'APROBADO' })
      const { unmount } = abrirComo(rol)
      await screen.findByRole('heading', { level: 1 })
      expect(screen.queryByRole('button', { name: BOTON_MONITOREO }), rol).not.toBeInTheDocument()
      unmount()
    }
  })

  // BUG-21: no existe el botón "Monitoreo ambiental: ON/OFF" en ninguna pantalla
  // (proyectosApi.cambiarMonitoreo está definido pero nadie lo llama).
  it.fails('IT-FE-18.6 el docente responsable cambia el monitoreo de OFF a ON', async () => {
    const llamadas = backendDeDetalle({ estado: 'APROBADO', monitoreo_activo: false })
    const usuario = userEvent.setup()
    abrirComo('DOCENTE')

    await usuario.click(await screen.findByRole('button', { name: BOTON_MONITOREO }, { timeout: 2000 }))

    await waitFor(() => expect(llamadas).toContain('monitoreo:true'))
    expect(await screen.findByRole('button', { name: /monitoreo ambiental.*on/i })).toBeInTheDocument()
  })

  it.fails('IT-FE-18.7 el coordinador también ve el botón en un proyecto en ejecución', async () => {
    backendDeDetalle({ estado: 'EN_EJECUCION' })
    abrirComo('COORDINADOR')
    expect(await screen.findByRole('button', { name: BOTON_MONITOREO }, { timeout: 2000 })).toBeInTheDocument()
  })

  it.fails('IT-FE-18.8 si el backend rechaza el cambio se muestra su mensaje', async () => {
    backendDeDetalle({ estado: 'APROBADO' })
    const mensaje = 'El monitoreo ambiental solo puede activarse en proyectos aprobados o en ejecución.'
    servidor.use(http.post(`${API}/proyectos/10/monitoreo/`, () => HttpResponse.json(respuestaApi(false, mensaje), { status: 400 })))
    const usuario = userEvent.setup()
    abrirComo('DOCENTE')

    await usuario.click(await screen.findByRole('button', { name: BOTON_MONITOREO }, { timeout: 2000 }))
    expect(await screen.findByText(mensaje)).toBeInTheDocument()
  })
})
