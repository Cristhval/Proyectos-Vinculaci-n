/** M1 · HU-09 y HU-11: formulario institucional de 7 fases (validaciones y guardado del borrador). */
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProyectoFormPage from '@/features/proyectos/ProyectoFormPage'
import { erroresDeFase } from '@/features/proyectos/formulario/validacion'
import { FASES, formularioVacio } from '@/features/proyectos/formulario/tipos'
import { API, servidor } from '../msw/servidor'
import { iniciarSesionComo, renderEnRuta } from '../utils'

describe('HU-09 Reglas de validación por fase', () => {
  it('IT-FE-09.1 el formulario tiene 7 fases', () => {
    expect(FASES).toHaveLength(7)
  })

  it('IT-FE-09.2 fase 1: título, carrera y resumen son obligatorios', () => {
    const errores = erroresDeFase(1, formularioVacio(), false)
    expect(errores).toMatchObject({
      titulo: 'Escribe el título del proyecto.',
      carreras: 'Elige al menos una carrera.',
      resumen: 'Escribe el resumen.',
    })
  })

  it('IT-FE-09.3 fase 1: título corto, con caracteres prohibidos y resumen de menos de 50', () => {
    const f = { ...formularioVacio(), titulo: 'Corto', carreras: ['1'], resumen: 'Resumen breve' }
    expect(erroresDeFase(1, f, false).titulo).toMatch(/al menos 10 caracteres/)
    expect(erroresDeFase(1, { ...f, titulo: 'Proyecto #1 de huertos' }, false).titulo).toMatch(/Quita los caracteres/)
    expect(erroresDeFase(1, f, false).resumen).toMatch(/al menos 50 caracteres/)
  })

  it('IT-FE-09.4 fase 1 completa no tiene errores', () => {
    const f = {
      ...formularioVacio(), titulo: 'Huertos urbanos comunitarios', carreras: ['1'],
      resumen: 'Huertos familiares con riego por goteo para cuarenta familias de la parroquia El Valle.',
    }
    expect(erroresDeFase(1, f, false)).toEqual({})
  })

  it('IT-FE-09.5 fase 5: fechas obligatorias, fin posterior al inicio y montos no negativos', () => {
    const f = { ...formularioVacio(), fecha_inicio: '2027-01-10', fecha_fin_planificada: '2026-12-01', monto_unl_economico: '-5' }
    const errores = erroresDeFase(5, f, false)
    expect(errores.fecha_fin_planificada).toBe('La fecha de fin debe ser posterior a la de inicio.')
    expect(errores.presupuesto).toBe('Los montos no pueden ser negativos.')
    expect(erroresDeFase(5, formularioVacio(), false)).toMatchObject({
      fecha_inicio: 'Elige la fecha de inicio.', fecha_fin_planificada: 'Elige la fecha de fin.',
    })
  })

  it('IT-FE-09.6 fase 6 exige responsable y fase 7 exige confirmar', () => {
    expect(erroresDeFase(6, formularioVacio(), false).responsable).toBe('Elige el docente responsable.')
    expect(erroresDeFase(7, formularioVacio(), false).confirm).toBe('Marca la casilla para confirmar los datos.')
    expect(erroresDeFase(7, formularioVacio(), true)).toEqual({})
  })
})

describe('HU-09 Pantalla del formulario', () => {
  it('IT-FE-09.7 "Siguiente" con la fase 1 vacía muestra los errores y no guarda nada', async () => {
    const enviados: string[] = []
    servidor.use(http.post(`${API}/proyectos/`, () => {
      enviados.push('POST /proyectos/')
      return HttpResponse.json({}, { status: 201 })
    }))
    iniciarSesionComo('DOCENTE')
    const usuario = userEvent.setup()
    renderEnRuta(<ProyectoFormPage />, { ruta: '/docente/proyectos/nuevo', patron: '/docente/proyectos/nuevo' })

    await usuario.click(await screen.findByRole('button', { name: /siguiente/i }))

    expect(await screen.findByText('Escribe el título del proyecto.')).toBeInTheDocument()
    expect(screen.getByText('Elige al menos una carrera.')).toBeInTheDocument()
    expect(screen.getByText('Revisa los campos marcados en rojo')).toBeInTheDocument()
    expect(enviados).toEqual([])
  })
})
