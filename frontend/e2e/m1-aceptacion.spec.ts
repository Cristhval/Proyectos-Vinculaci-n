/**
 * M1 · Pruebas de aceptación E2E (Dado / Cuando / Entonces) contra los servicios reales en local.
 * Cada escenario prepara sus datos por API (como lo haría el sistema en uso) y verifica el criterio
 * de aceptación usando la interfaz, como lo haría la persona usuaria.
 *
 * Los escenarios marcados con `test.fail()` describen un criterio que HOY NO SE CUMPLE por un bug
 * documentado en docs/pruebas/m1-informe-pruebas.md. Cuando se corrija, Playwright avisará.
 */
import { expect, test } from '@playwright/test'
import { api, entrarComo, proyectoEnEstado, sesion } from './soporte/entorno'

const unico = () => Date.now().toString(36).slice(-5)

test.describe('M1 · Aceptación', () => {
  test('E2E-01 [HU-09, HU-08] El Docente crea un proyecto y lo ve en su lista', async ({ page }) => {
    const titulo = `Huertos escolares E2E ${unico()}`

    await test.step('Dado que el Docente entra a "Nuevo proyecto"', async () => {
      await entrarComo(page, 'DOCENTE')
      await page.goto('/docente/proyectos/nuevo')
      await expect(page.locator('#titulo')).toBeVisible()
    })

    await test.step('Cuando completa la fase 1 (título, carrera y resumen) y pulsa "Siguiente"', async () => {
      await page.locator('#titulo').fill(titulo)
      await page.getByPlaceholder('Buscar carrera').fill('Computación')
      await page.getByRole('checkbox', { name: 'Computación' }).first().click()
      await page.locator('#resumen').fill('Huertos escolares con riego por goteo para cuarenta familias de la parroquia El Valle, Loja.')
      await page.getByRole('button', { name: /siguiente/i }).click()
    })

    await test.step('Entonces el proyecto queda guardado como borrador', async () => {
      await expect(page).toHaveURL(/\/docente\/proyectos\/\d+\/editar/, { timeout: 20_000 })
    })

    await test.step('Y aparece en su lista de proyectos con estado Borrador', async () => {
      await page.goto('/docente/proyectos')
      const fila = page.getByRole('row').filter({ hasText: titulo })
      await expect(fila).toBeVisible()
      await expect(fila).toContainText(/borrador/i)
    })
  })

  test('E2E-02 [HU-18] El Docente activa el monitoreo ambiental, recarga y sigue en ON', async ({ page }) => {
    // BUG-21: la interfaz no tiene el botón "Monitoreo ambiental: ON/OFF".
    test.fail(true, 'BUG-21: no existe el botón ON/OFF en el detalle del proyecto')
    const proyecto = await proyectoEnEstado(`Monitoreo cultivo E2E ${unico()}`, 'APROBADO')

    await test.step('Dado un proyecto Aprobado del Docente con el monitoreo en OFF', async () => {
      await entrarComo(page, 'DOCENTE')
      await page.goto(`/docente/proyectos/${proyecto.id}`)
      await expect(page.getByRole('heading', { level: 1, name: /E2E/ })).toBeVisible()
    })

    await test.step('Cuando pulsa "Monitoreo ambiental: ON/OFF"', async () => {
      await page.getByRole('button', { name: /monitoreo ambiental/i }).click({ timeout: 5_000 })
    })

    await test.step('Entonces, al recargar la página, el monitoreo sigue en ON', async () => {
      await page.reload()
      await expect(page.getByRole('button', { name: /monitoreo ambiental.*on/i })).toBeVisible()
      const detalle = await api('DOCENTE', 'GET', `/proyectos/${proyecto.id}/`)
      expect(detalle.monitoreo_activo).toBe(true)
    })
  })

  test('E2E-03 [HU-18] El Estudiante no ve el botón ON/OFF', async ({ page }) => {
    const proyecto = await proyectoEnEstado(`Participación estudiantil E2E ${unico()}`, 'APROBADO')
    await api('DOCENTE', 'POST', '/participantes/', {
      proyecto: proyecto.id, usuario: sesion('ESTUDIANTE').user.id, rol: 'ESTUDIANTE', horas_comprometidas: '20',
    })

    await test.step('Dado un Estudiante que participa en un proyecto Aprobado', async () => {
      await entrarComo(page, 'ESTUDIANTE')
    })

    await test.step('Cuando abre el detalle del proyecto', async () => {
      await page.goto(`/estudiante/proyectos/${proyecto.id}`)
      await expect(page.getByRole('heading', { level: 1, name: /Participación estudiantil E2E/ })).toBeVisible()
    })

    await test.step('Entonces no ve el botón de monitoreo ambiental', async () => {
      await expect(page.getByRole('button', { name: /monitoreo ambiental/i })).toHaveCount(0)
    })

    await test.step('Y la API también le niega el cambio (403)', async () => {
      await expect(api('ESTUDIANTE', 'POST', `/proyectos/${proyecto.id}/monitoreo/`, { activo: true })).rejects.toThrow(/→ 403/)
    })
  })

  test('E2E-04 [HU-12] El Coordinador aprueba un proyecto', async ({ page }) => {
    const proyecto = await proyectoEnEstado(`Agua segura E2E ${unico()}`, 'EN_REVISION')

    await test.step('Dado un proyecto En revisión', async () => {
      await entrarComo(page, 'COORDINADOR')
      await page.goto(`/coordinador/proyectos/${proyecto.id}`)
      await expect(page.getByRole('heading', { level: 1, name: /E2E/ })).toBeVisible()
    })

    await test.step('Cuando el Coordinador pulsa "Aprobar" y confirma', async () => {
      await page.getByRole('button', { name: /^aprobar$/i }).click()
      await page.getByRole('button', { name: /aprobar proyecto/i }).click()
    })

    await test.step('Entonces ve "Proyecto aprobado correctamente" y el estado pasa a Aprobado', async () => {
      await expect(page.getByText('Proyecto aprobado correctamente')).toBeVisible()
      await page.getByRole('button', { name: /^aceptar$/i }).click()
      const detalle = await api('COORDINADOR', 'GET', `/proyectos/${proyecto.id}/`)
      expect(detalle.estado).toBe('APROBADO')
      await expect(page.getByRole('button', { name: /^aprobar$/i })).toHaveCount(0)
    })

    await test.step('Y la aprobación queda en la auditoría', async () => {
      const registros = await api('ADMIN', 'GET', `/auditoria/registros/?entidad=Proyecto&entidad_id=${proyecto.id}&accion=APROBAR`)
      expect(registros.count).toBeGreaterThanOrEqual(1)
    })
  })

  test('E2E-05 [HU-15, HU-17] Se registra un avance con evidencia', async ({ page }) => {
    const proyecto = await proyectoEnEstado(`Reciclaje comunitario E2E ${unico()}`, 'EN_EJECUCION')
    const estudiante = sesion('ESTUDIANTE').user
    await api('DOCENTE', 'POST', '/participantes/', { proyecto: proyecto.id, usuario: estudiante.id, rol: 'ESTUDIANTE', horas_comprometidas: '20' })
    const actividad = await api('DOCENTE', 'POST', '/actividades/', {
      proyecto: proyecto.id, codigo: 'A-01', nombre: 'Clasificación de residuos',
      descripcion: 'Taller de clasificación en la escuela.', responsable: estudiante.id,
      fecha_inicio: '2026-12-01', fecha_fin: '2027-01-30',
    })
    const descripcion = 'Se dictó el taller de clasificación de residuos a 35 estudiantes de la escuela.'

    await test.step('Dado un Estudiante responsable de una actividad en ejecución', async () => {
      await entrarComo(page, 'ESTUDIANTE')
      await page.goto(`/estudiante/proyectos/${proyecto.id}/actividades/${actividad.id}`)
      await expect(page.getByRole('button', { name: /registrar avance/i })).toBeVisible()
    })

    await test.step('Cuando registra un avance con descripción y 2 horas', async () => {
      await page.getByRole('button', { name: /registrar avance/i }).click()
      // El componente Modal no expone role="dialog": se ubican los campos por su texto.
      await expect(page.getByRole('heading', { level: 2, name: 'Registrar avance' })).toBeVisible()
      await page.getByPlaceholder(/describe las actividades realizadas/i).fill(descripcion)
      await page.getByRole('spinbutton').last().fill('2')
      await page.getByRole('button', { name: 'Registrar avance', exact: true }).last().click()
      await expect(page.getByText(descripcion)).toBeVisible()
    })

    await test.step('Y adjunta una fotografía como evidencia', async () => {
      await page.getByRole('button', { name: /agregar evidencia/i }).click()
      await page.getByPlaceholder('Ej: Foto registro campo').fill('Foto del taller')
      await page.locator('input[type="file"]').last().setInputFiles({
        name: 'taller.png', mimeType: 'image/png',
        // PNG de 1×1 píxel.
        buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'),
      })
      await page.getByRole('button', { name: 'Agregar evidencia', exact: true }).last().click()
      await expect(page.getByText('Evidencia agregada correctamente')).toBeVisible()
      await page.getByRole('button', { name: 'Aceptar', exact: true }).click()
    })

    await test.step('Entonces el avance queda Pendiente de revisión y la evidencia se ve en la actividad', async () => {
      await expect(page.getByText('Foto del taller')).toBeVisible()
      const avances = await api('DOCENTE', 'GET', `/avances/?actividad=${actividad.id}`)
      expect(avances.results).toHaveLength(1)
      expect(avances.results[0]).toMatchObject({ estado: 'PENDIENTE', registrado_por: estudiante.id })
      const evidencias = await api('DOCENTE', 'GET', `/evidencias/?actividad=${actividad.id}`)
      expect(evidencias.results.map((e: { titulo: string }) => e.titulo)).toContain('Foto del taller')
    })
  })
})
