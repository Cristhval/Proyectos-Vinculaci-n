# Informe de pruebas · Módulo 3: Monitoreo y alertas

| | |
|---|---|
| **Tarea** | M3: pruebas y aceptación |
| **Hito** | H5 "Módulo 3 (tiempo real, historial y alertas)" |
| **Sprint** | Sprint 5 |
| **Responsable** | Mateo Rojas (Desarrollador) |
| **Fecha** | 29 de diciembre de 2026 |
| **Rama** | `test/m3-aceptacion` (sale de `main`) |

## 1. Alcance

Se probaron las dos historias del Módulo 3 que ya están implementadas:

- **HU-29 Mediciones en tiempo real**: último valor de cada variable con unidad y hora, actualización sin
  recargar, resaltado fuera de rango y varios dispositivos por proyecto.
- **HU-30 Historial de mediciones**: filtros por fecha y hora y por dispositivo, tabla paginada de la más
  reciente a la más antigua, gráfico por variable, mensaje sin datos, resumen por hora y exportación CSV.

Quedan **fuera de esta entrega**, sin pruebas: HU-31 (umbrales configurables), HU-32 (alertas
automáticas) y HU-33 (centro de alertas). Su backend todavía no existe en `main`: el modelo de IoT solo
tiene `DispositivoIoT` y `Medicion`, y las tareas «M3: umbrales configurables y alertas» y
«M3: visualización en tiempo real e historial (backend)» siguen en *To Do* en Notion. Se probarán cuando
se unan a `main`.

Se siguió la misma regla del M1: **no se cambió la lógica de negocio**. Cuando una prueba descubre un
incumplimiento, describe lo que pide la HU y se marca como *fallo esperado* (`@expectedFailure` en Django,
`it.fails` en Vitest, `test.fail` en Playwright) con su código `BUG-xx`. La numeración continúa la del
informe del M1.

## 2. Herramientas y archivos

| Nivel | Herramienta | Qué se prueba | Archivos |
|---|---|---|---|
| Integración backend | Django `APITestCase` (DRF) | `GET /api/v1/dispositivos/{id}/mediciones/` y `GET /api/v1/proyectos/{id}/dispositivos/` con JWT RS256, igual que el frontend | `iot/tests_integracion_m3.py` (reutiliza `proyectos/m1_fixtures.py`) |
| Integración frontend | Vitest + React Testing Library + MSW | Vista `MonitoreoDispositivo`, resumen por hora, CSV y rangos contra una API simulada con la misma forma de respuesta | `frontend/src/test/m3/**` |
| Aceptación (E2E) | Playwright | Escenarios Dado / Cuando / Entonces con auth-service, API y frontend reales; la medición se envía con `Authorization: Device <token>`, como el ESP32 | `frontend/e2e/m3-aceptacion.spec.ts` |

## 3. Resultados

| Suite | Pruebas | Pasan | Fallo esperado (bug documentado) | Fallan |
|---|---:|---:|---:|---:|
| Integración backend M3 | 16 | 14 | 2 (BUG-25, BUG-26) | 0 |
| Integración frontend M3 | 20 | 17 | 3 (BUG-22, BUG-23, BUG-24) | 0 |
| Aceptación E2E M3 | 4 | 3 | 1 (BUG-23) | 0 |

Con las suites completas (`python manage.py test`, `npm test`, `npm run test:e2e`): API principal
211 pruebas, 200 pasan y 11 son fallo esperado; frontend 47 pruebas en verde; E2E 9 escenarios en verde.
`npm run lint`, `npm run check:roles` y `npm run build` siguen sin errores.

### Criterios de aceptación

| HU | Criterio | Prueba | Resultado |
|---|---|---|---|
| HU-29 | Último valor de cada variable con unidad y hora | `test_it_29_1_*`, IT-FE-29.1, E2E-M3-01 | Cumple |
| HU-29 | Se actualiza cada 10 s como máximo sin recargar | `test_it_29_1_la_lectura_nueva_*`, IT-FE-29.2 | **BUG-22** |
| HU-29 | Un valor fuera de rango se resalta en rojo | IT-FE-29.3, E2E-M3-04 | **BUG-23** |
| HU-29 | Varios dispositivos: uno por dispositivo con su estado | `test_it_29_4_*` | Cumple en parte (OBS-08) |
| HU-30 | Filtro por rango de fecha y hora | `test_it_30_1_*`, IT-FE-30.1 | **BUG-26** (fecha final) y OBS-07 |
| HU-30 | Filtro por dispositivo | `test_it_30_1_cada_dispositivo_*` | Cumple |
| HU-30 | Filtro por variable | — | OBS-06 |
| HU-30 | Tabla paginada, de la más reciente a la más antigua | `test_it_30_2_*`, IT-FE-30.2, E2E-M3-02 | Cumple |
| HU-30 | Gráfico de línea por variable | IT-FE-30.3 | Cumple |
| HU-30 | Sin datos: "No hay mediciones en este período" | `test_it_30_4_*`, IT-FE-30.4 | **BUG-24** |
| HU-30 | Resumen por hora con promedio, mínimo y máximo | IT-FE-30.5, E2E-M3-02 | Cumple, con **BUG-25** si hay más de 100 lecturas en 24 h |
| HU-30 | Historial y resumen en CSV | `test_it_30_6_*`, IT-FE-30.6, E2E-M3-03 | Cumple |

## 4. Bugs encontrados

| Código | HU | Descripción | Dónde | Prueba |
|---|---|---|---|---|
| BUG-22 | HU-29 | La tarjeta «Tiempo real» se refresca cada 60 s (`REFRESCO_MS = 60_000`, texto «Se actualiza cada minuto»); la HU pide 10 s como máximo. | `frontend/.../monitoreo/MonitoreoDispositivo.tsx` | IT-FE-29.2 |
| BUG-23 | HU-29 | Un valor fuera del rango de referencia (≤ 10 °C, ≥ 35 °C, humedad ≥ 85 %) se muestra con el mismo color que uno normal. Los umbrales solo aparecen como líneas en el gráfico. | `frontend/.../monitoreo/IndicadoresTiempoReal.tsx` | IT-FE-29.3, E2E-M3-04 |
| BUG-24 | HU-30 | Con un rango sin datos se lee «Sin datos de temperatura en este rango.» (uno por gráfico) y «Sin mediciones en este rango» en la tabla; la HU pide «No hay mediciones en este período». | `frontend/.../monitoreo/HistorialGrafico.tsx`, `TablaMediciones.tsx` | IT-FE-30.4 |
| BUG-25 | HU-30 | El frontend pide `page_size=500` para el resumen de 24 h y los gráficos, pero la paginación limita a 100 (`max_page_size`). Con el intervalo aprobado de 5 min hay 288 lecturas al día: el resumen y los gráficos solo usan las 100 más recientes (unas 8 h). La exportación CSV no se afecta porque recorre `next`. | `core/utils.py` (`FlexiblePageNumberPagination`) y `useMediciones.ts` | `test_it_30_5_*` |
| BUG-26 | HU-30 | `hasta=AAAA-MM-DD` se interpreta como las 00:00 de ese día y deja fuera el día completo. En Python 3.11 o superior `parse_datetime` acepta fechas sin hora, así que nunca se llega a la rama que suma el fin del día. Afecta al rango «Personalizado». | `iot/views.py` (`_fecha_param`) | `test_it_30_1_hasta_*` |

## 5. Observaciones (sin prueba en rojo)

- **OBS-06 (HU-30):** no hay un selector de variable; el historial muestra a la vez un gráfico por cada
  variable que mide el dispositivo.
- **OBS-07 (HU-30):** el rango «Personalizado» solo permite elegir fechas, no horas. El backend sí acepta
  fecha y hora ISO 8601.
- **OBS-08 (HU-29):** con varios dispositivos, la pestaña Dispositivos los lista en una tabla con su
  estado y última lectura, y el tiempo real se ve al abrir cada uno. No hay una tarjeta de valores por
  dispositivo en una misma vista.

## 6. Prueba con el ESP32 físico (PA-27.6, M2)

El 29/12/2026 se probó el firmware `firmware/esp32_sensores` con un ESP32, un DHT11 y un MQ-135 contra
producción: respuestas `201 Medición registrada`, estado **En línea**, resumen por hora y gráficos con los
umbrales; el backend rechazó con `429` un envío antes de 30 s y el equipo lo reintentó. Con la red cortada,
las lecturas quedaron en la cola local (`-1 connection refused`) y se reenviaron al volver la conexión.
Quedan dos pendientes del firmware: el MQ-135 marca un valor fijo (5 ppm y luego 420 ppm tras calibrar
R0), y la cola no se vacía porque sale una lectura por ciclo mientras entra otra (RF-38 pide reenvío por
lotes).

## 7. Cómo ejecutar

```bash
python manage.py test iot.tests_integracion_m3          # backend M3
cd frontend && npx vitest run src/test/m3               # frontend M3
cd frontend && npx playwright test e2e/m3-aceptacion.spec.ts   # aceptación M3
```
