# Informe de pruebas · Módulo 1: Gestión de proyectos de vinculación

| | |
|---|---|
| **Tarea** | M1: pruebas de integración frontend-backend y aceptación |
| **Hito** | H3 "Módulo 1 completo (proyectos + ON/OFF)" |
| **Sprint** | Sprint 3 |
| **Responsable** | Mateo Rojas (Desarrollador) |
| **Fecha** | 29 de noviembre de 2026 |
| **Rama** | `test/m1-integracion-aceptacion` (sale de `feature/modulo-autenticacion`, la única rama con HU-18) |

> **Actualización del 29/12/2026.** Las secciones siguientes conservan el resultado del 29/11/2026.
> Desde entonces se corrigieron BUG-01 a BUG-06, BUG-09, BUG-12, BUG-14, BUG-16, BUG-18 y BUG-19, y se
> quitó la marca de fallo esperado de sus 13 pruebas. También se actualizaron las cinco pruebas de
> OBS-01 (ahora las ejecuta un Docente y usan `/api/v1/reportes/dashboard/`) y se agregó la
> configuración de ESLint de OBS-05.
> API principal: 195 pruebas, 186 pasan y 9 son fallo esperado (BUG-07, 08, 10, 11, 13, 15 y 17).
> BUG-20 y BUG-21 siguen abiertos en el frontend.

## 1. Alcance

Se probaron las historias del Módulo 1 que entran en el hito H3: consulta, creación, detalle, edición y
eliminación de proyectos (HU-08 a HU-11), revisión y cambio de estado (HU-12), participantes (HU-13),
actividades (HU-14), avances (HU-15 y HU-16), evidencias (HU-17), monitoreo ambiental ON/OFF (HU-18)
y auditoría (HU-24). También se comprobó la sesión con JWT: sin token o con un token inválido, la API
responde 401.

Quedan **fuera de esta entrega**, sin pruebas nuevas: convenios (HU-19), instituciones (HU-20),
informes (HU-21), informes con IA (HU-22) y formatos (HU-23).

Regla seguida: **no se cambió la lógica de negocio**. Cuando una prueba descubre un incumplimiento,
la prueba describe lo que pide la HU y se marca como *fallo esperado* (`@expectedFailure` en Django,
`it.fails` en Vitest, `test.fail` en Playwright) con su código `BUG-xx`. Así la suite sigue en verde,
el bug queda a la vista y, cuando alguien lo corrija, la herramienta avisa ("unexpected success")
para quitar la marca.

## 2. Herramientas y niveles de prueba

| Nivel | Herramienta | Qué se prueba | Archivos |
|---|---|---|---|
| Integración backend | Django `APITestCase` (DRF) | Endpoints `/api/v1/...` de punta a punta, autenticando con **JWT RS256 Bearer** igual que el frontend; SQLite en memoria | `proyectos/tests_integracion_m1.py`, `seguimiento/tests_integracion_m1.py`, `proyectos/m1_fixtures.py` |
| Integración frontend | Vitest 3 + React Testing Library + MSW 2 (jsdom) | Servicios de API y pantallas del M1 contra una API simulada con **las mismas rutas y la misma forma de respuesta** que el backend | `frontend/src/test/**` |
| Aceptación (E2E) | Playwright 1.65 (Chromium) | Escenarios Dado / Cuando / Entonces contra **auth-service, API y frontend reales** levantados en local | `frontend/e2e/**`, `frontend/playwright.config.ts` |

**Datos de prueba E2E.** Cada ejecución crea bases SQLite nuevas en `frontend/e2e/.tmp/` y un par de
claves RSA temporal. No se tocan `db.sqlite3` ni los `.env`. El comando
`auth_service/.../sembrar_e2e.py` crea una cuenta **ficticia** por rol (`e2e_admin`,
`e2e_coordinador`, `e2e_docente`, `e2e_estudiante`, `e2e_directivo`, con correos del subdominio
`prueba.unl.edu.ec`). La contraseña sale de la variable `E2E_PASSWORD`, y el comando solo funciona
con `DEBUG=True`. No se usan credenciales reales.

**Inicio de sesión en E2E.** El formulario de login exige marcar el reCAPTCHA de Google, que no se
puede automatizar. Por eso los escenarios inician sesión por API (`POST /api/auth/login/`, el mismo
endpoint que usa el formulario) y guardan el token en `localStorage` igual que el login real. El
login por formulario es HU-01, que no pertenece al M1.

## 3. Resultados

| Suite | Pruebas | Pasan | Fallo esperado (bug documentado) | Fallan |
|---|---:|---:|---:|---:|
| Integración backend M1 (nuevas) | 73 | 51 | 22 | 0 |
| Backend existentes (API principal) | 122 | 117 | 0 | **5** (pruebas antiguas, ver OBS-01) |
| auth-service existentes | 121 | 121 | 0 | 0 |
| Integración frontend M1 (nuevas) | 27 | 23 | 4 | 0 |
| Aceptación E2E M1 (nuevas) | 5 | 4 | 1 | 0 |
| **Total nuevas de esta tarea** | **105** | **78** | **27** | **0** |

Ejecución del 29/11/2026 en Windows 11, Python 3.13.1, Node 22.20.0.

## 4. Matriz de trazabilidad HU → criterio → prueba → resultado

Convención de nombres:
- `B:` prueba del backend. Las de proyectos están en `proyectos.tests_integracion_m1` y las de seguimiento en `seguimiento.tests_integracion_m1`.
- `F:` prueba de Vitest.
- `E:` escenario de Playwright.
- **Pasa**: el criterio se cumple.
- **Falla (BUG-xx)**: la prueba demuestra que el criterio no se cumple.

### HU-08 Consulta y filtrado de proyectos

| Criterio | Prueba | Resultado |
|---|---|---|
| La tabla muestra código, título, tipo, estado, responsable y fechas | B: `test_it_08_1_la_tabla_trae_...` · F: `IT-FE-08.2` | Pasa |
| Buscar por título o código y filtrar por estado y tipo | B: `test_it_08_2_busca_por_titulo_o_codigo_...` · F: `IT-FE-08.3` · F: `IT-FE-08.1` | Pasa |
| Indicador de monitoreo ON/OFF y filtro por él | B: `test_it_08_3_filtra_por_indicador_de_monitoreo` · F: `IT-FE-08.6` | **Falla (BUG-08, BUG-20)** |
| El estudiante solo ve los proyectos en los que participa | B: `test_it_08_4_visibilidad_por_rol` | Pasa |
| Si la API falla, se avisa al usuario | F: `IT-FE-08.5` | Pasa |

### HU-09 Creación de proyectos

| Criterio | Prueba | Resultado |
|---|---|---|
| El formulario tiene 7 pasos | F: `IT-FE-09.1` | Pasa |
| Al pasar del paso 1 se guarda como borrador | B: `test_it_09_1_docente_crea_borrador_...` · E: `E2E-01` | Pasa |
| No avanza si falta un campo obligatorio | F: `IT-FE-09.2` a `IT-FE-09.7` · B: `test_it_09_4_sin_titulo_400`, `test_it_09_5_tipo_invalido_400` | Pasa |
| Solo el Docente (o el Admin) crea; Coordinador y Estudiante no | B: `test_it_09_3_...403` · F: `IT-FE-08.4` | Pasa |
| El docente no crea proyectos a nombre de otro docente | B: `test_it_09_6_docente_no_crea_proyectos_a_nombre_de_otro` | **Falla (BUG-03)** |
| Crear queda en la auditoría | B: `test_it_09_2_crear_queda_en_la_auditoria` | Pasa |
| Hasta 5 anexos de máximo 10 MB | Sin prueba nueva: `proyectos/tests_anexos.py` ya existía | No evaluado |

### HU-10 Detalle del proyecto

| Criterio | Prueba | Resultado |
|---|---|---|
| El encabezado muestra título, código, responsable, carrera, tipo, estado y prioridad | B: `test_it_10_1_detalle_con_encabezado_...` · F: `IT-FE-10.1` | Pasa |
| Pestañas Información, Actividades, Participantes, Informes e Historial | F: `IT-FE-10.1` | Pasa |
| Los botones cambian según el estado y el rol | F: `IT-FE-10.3`, `IT-FE-12.2` | Pasa |
| Un estudiante ajeno o un proyecto inexistente dan 404; el error se muestra | B: `test_it_10_2_...404`, `test_it_10_3_...404` · F: `IT-FE-10.2` | Pasa |

### HU-11 Edición de proyectos en borrador

| Criterio | Prueba | Resultado |
|---|---|---|
| El responsable y el admin editan un borrador, y el cambio queda en el historial | B: `test_it_11_1_responsable_y_admin_editan_...` | Pasa |
| El Coordinador, el Estudiante y otro docente no editan | B: `test_it_11_2_...403`, `test_it_11_3_otro_docente_...` | Pasa |
| El Directivo no edita proyectos ajenos | B: `test_it_11_4_directivo_no_edita_proyectos_ajenos` | **Falla (BUG-02)** |
| Un proyecto En revisión o en un estado posterior no se edita | B: `test_it_11_5_proyecto_en_revision_no_se_edita` | **Falla (BUG-04)** |
| El estado no se cambia con un PATCH (solo con el flujo de revisión) | B: `test_it_11_6_el_estado_no_se_cambia_por_patch` | **Falla (BUG-01)** |

### Eliminación (CRUD)

| Criterio | Prueba | Resultado |
|---|---|---|
| El Coordinador y el Admin eliminan, y queda en la auditoría | B: `test_it_crud_1_...` | Pasa |
| El Docente, el Estudiante y el Directivo reciben 403 | B: `test_it_crud_2_...403` | Pasa |

### HU-12 Revisión y cambio de estado

| Criterio | Prueba | Resultado |
|---|---|---|
| El Docente envía a revisión y se notifica a coordinación | B: `test_it_12_1_...` | Pasa |
| El Coordinador aprueba, con auditoría y notificación | B: `test_it_12_2_...` · F: `IT-FE-12.1` · E: `E2E-04` | Pasa |
| El Coordinador rechaza y el proyecto vuelve a Borrador | B: `test_it_12_3_...` | Pasa |
| No se aprueba un borrador (400) | B: `test_it_12_4_...400` | Pasa |
| Solo coordinación aprueba; el responsable y el estudiante no | B: `test_it_12_5_solo_coordinacion_aprueba_...` · F: `IT-FE-12.2` (la UI sí oculta el botón) | **Falla en la API (BUG-05)** |
| El responsable inicia, suspende, reanuda y finaliza | B: `test_it_12_6_...` | Pasa |
| El Admin cierra y cancela | B: `test_it_12_7_...` | Pasa |
| Solo el Admin cierra o cancela | B: `test_it_12_8_solo_admin_cierra_o_cancela` | **Falla (BUG-06)** |
| Cada cambio de estado genera una notificación | B: `test_it_12_9_...notificacion` | **Falla (BUG-07)** |
| Cada cambio de estado queda en la auditoría | B: `test_it_12_10_...auditoria` | Pasa |

### HU-13 Gestión de participantes

| Criterio | Prueba | Resultado |
|---|---|---|
| El responsable agrega un estudiante, y este ve el proyecto en su lista | B: `test_it_13_1_...` | Pasa |
| El Estudiante no agrega participantes | B: `test_it_13_2_...403` | Pasa |

### HU-14 Gestión de actividades

| Criterio | Prueba | Resultado |
|---|---|---|
| El responsable crea una actividad (código, nombre, fechas, responsable) y aparece en el detalle | B: `test_it_14_1_...` | Pasa |
| El Estudiante y el Directivo no crean actividades; el código no se repite en el proyecto | B: `test_it_14_2_...403`, `test_it_14_3_...400` | Pasa |
| El responsable edita la actividad | B: `test_it_14_4_...` | Pasa |
| Otro docente no crea actividades en un proyecto ajeno | B: `test_it_14_5_...` | **Falla (BUG-09)** |
| El responsable elimina sus actividades | B: `test_it_14_6_...` | **Falla (BUG-10)** |
| Una actividad vencida pasa a Atrasada automáticamente | B: `test_it_14_7_actividad_vencida_pasa_a_atrasada` | **Falla (BUG-11)** |

### HU-15 Registro de avances

| Criterio | Prueba | Resultado |
|---|---|---|
| El estudiante registra un avance, queda Pendiente y se avisa al docente | B: `test_it_15_1_...` · E: `E2E-05` | Pasa |
| La descripción tiene entre 20 y 500 caracteres | B: `test_it_15_2_...` | **Falla en la API (BUG-13)** |
| Las horas van en incrementos de 0,5 | B: `test_it_15_3_...` | **Falla en la API (BUG-13)** |
| Si marca dificultades, debe escribir acciones correctivas | B: `test_it_15_4_...` | **Falla en la API (BUG-13)** |
| El estudiante solo registra avances en sus propias actividades | B: `test_it_15_5_...` | **Falla (BUG-14)** |
| Una actividad inexistente da 400 | B: `test_it_15_6_...` | Pasa |

### HU-16 Aprobación de avances

| Criterio | Prueba | Resultado |
|---|---|---|
| El docente ve autor, fecha, porcentaje, horas y dificultades | B: `test_it_16_1_...` | Pasa |
| Al aprobar se actualiza el progreso de la actividad | B: `test_it_16_2_...` | Pasa |
| Al rechazar, el estudiante ve el motivo y recibe una notificación | B: `test_it_16_3_...` | Pasa |
| El motivo de rechazo tiene mínimo 10 caracteres | B: `test_it_16_4_...` | **Falla en la API (BUG-15)** |
| Solo el docente aprueba; el estudiante no | B: `test_it_16_5_...` | **Falla (BUG-16)** |
| El estudiante recibe una notificación también al aprobarse su avance | B: `test_it_16_6_...` | **Falla (BUG-17)** |

### HU-17 Carga de evidencias

| Criterio | Prueba | Resultado |
|---|---|---|
| Se sube un archivo (multipart), el avance lo muestra y se puede descargar | B: `test_it_17_1_...` · E: `E2E-05` | Pasa |
| Tipos Fotografía, Documento, Video, Enlace (con URL) y Otro | B: `test_it_17_2_...`, `test_it_17_3_tipo_invalido_400` | Pasa |
| Cada archivo pesa máximo 10 MB | B: `test_it_17_4_...` | **Falla (BUG-18)** |
| Solo el autor o el admin eliminan una evidencia | B: `test_it_17_5_...` (Pasa) · `test_it_17_6_...`, `test_it_17_7_...` | **Falla (BUG-19)** |
| Sin sesión no se sube (401) | B: `test_it_17_8_...401` | Pasa |

### HU-18 Monitoreo ambiental ON/OFF

El backend ya tenía 12 pruebas (`proyectos/tests_monitoreo.py`) y todas pasan. Las de aquí recorren el
flujo completo como lo haría el frontend.

| Criterio | Prueba | Resultado |
|---|---|---|
| El responsable, el Coordinador y el Admin activan y desactivan; `monitoreo_activo` se ve en el detalle y en la lista | B: `test_it_18_1_...`, `test_it_18_2_...` · F: `IT-FE-18.1` | Pasa (API) |
| Solo se activa en proyectos Aprobados o En ejecución (400 con mensaje) | B: `test_it_18_6_...` · F: `IT-FE-18.3` | Pasa (API) |
| Con OFF no se aceptan mediciones y se conserva el historial | B: `test_it_18_5_con_off_no_acepta_mediciones_...` | Pasa |
| Estudiantes y directivos no ven el botón (y la API les responde 403) | B: `test_it_18_3_...403` · F: `IT-FE-18.2`, `IT-FE-18.5` · E: `E2E-03` | Pasa (*la UI cumple porque el botón no existe para nadie*) |
| Cada cambio genera una notificación y un registro en la auditoría | B: `test_it_18_4_...` | Pasa |
| Errores 400, 404 y 401 | B: `test_it_18_7_errores_400_404_401` | Pasa |
| El botón "Monitoreo ambiental: ON/OFF" aparece y cambia el estado | F: `IT-FE-18.6`, `IT-FE-18.7` · E: `E2E-02` | **Falla (BUG-21)** |
| La UI muestra el error que devuelve el backend | F: `IT-FE-18.8` | **Falla (BUG-21)** |
| Con OFF, la pestaña Dispositivos explica que el monitoreo está desactivado | F: `IT-FE-18.4` | Pasa |
| Al pasar a ON aparecen las pestañas Mediciones, Alertas y Dashboard | No evaluado: son del M3 y del M4, ver OBS-04 | Fuera de H3 |

### HU-24 Consulta de auditoría

| Criterio | Prueba | Resultado |
|---|---|---|
| Cada registro muestra usuario, acción, entidad, identificador, detalle, fecha e IP | B: `test_it_24_1_...` | Pasa |
| Se filtra por usuario, acción, entidad y rango de fechas | B: `test_it_24_2_...` | Pasa |
| Solo el administrador tiene acceso | B: `test_it_24_3_solo_el_administrador_accede_403` | **Falla (BUG-12)** |
| Exportar a Excel | Sin prueba (se hace en el navegador) | No evaluado |

### Sesión

| Criterio | Prueba | Resultado |
|---|---|---|
| Sin sesión, los endpoints del M1 responden 401 | B: `test_it_auth_1_...` | Pasa |
| Con un token inválido, la API responde 401 | B: `test_it_auth_2_...` | Pasa |
| Si el token vence, el frontend lo renueva y repite la petición | F: `IT-FE-AUTH.1` | Pasa |

## 5. Pruebas de aceptación (Dado / Cuando / Entonces)

Archivo: `frontend/e2e/m1-aceptacion.spec.ts`. Se ejecutan contra auth-service, la API y el frontend reales.

**E2E-01 · HU-09, HU-08 · El Docente crea un proyecto y lo ve en su lista** → **Pasa**
- **Dado** que el Docente entra a "Nuevo proyecto",
- **cuando** completa la fase 1 (título, carrera y resumen) y pulsa "Siguiente",
- **entonces** el proyecto se guarda como borrador y la pantalla pasa a `/docente/proyectos/{id}/editar`,
- **y** el proyecto aparece en su lista con estado Borrador.

**E2E-02 · HU-18 · El Docente activa el monitoreo, recarga y sigue en ON** → **Falla (BUG-21)**
- **Dado** un proyecto Aprobado del Docente con el monitoreo en OFF,
- **cuando** pulsa "Monitoreo ambiental: ON/OFF",
- **entonces**, al recargar la página, el monitoreo sigue en ON.
- *Resultado:* el botón no existe en la pantalla. El backend sí guarda el cambio (ver `test_it_18_1`).

**E2E-03 · HU-18 · El Estudiante no ve el botón ON/OFF** → **Pasa**
- **Dado** un Estudiante que participa en un proyecto Aprobado,
- **cuando** abre el detalle del proyecto,
- **entonces** no ve el botón de monitoreo ambiental,
- **y** si intenta el cambio por la API recibe 403.

**E2E-04 · HU-12 · El Coordinador aprueba un proyecto** → **Pasa**
- **Dado** un proyecto En revisión,
- **cuando** el Coordinador pulsa "Aprobar" y confirma,
- **entonces** ve "Proyecto aprobado correctamente" y el estado pasa a Aprobado,
- **y** la aprobación queda registrada en la auditoría.

**E2E-05 · HU-15, HU-17 · Se registra un avance con evidencia** → **Pasa**
- **Dado** un Estudiante responsable de una actividad de un proyecto En ejecución,
- **cuando** registra un avance (descripción y 2 horas)
- **y** adjunta una fotografía como evidencia,
- **entonces** el avance queda Pendiente de revisión a su nombre y la evidencia se ve en la actividad.

### Guía manual (si no se puede ejecutar Playwright)

1. Levanta los tres servicios con `DEBUG=True` (ver la sección 7).
2. Crea las cuentas de prueba: `cd auth_service` y `E2E_PASSWORD=<contraseña de prueba> python manage.py sembrar_e2e`.
3. **E2E-01:** entra como `e2e_docente` y ve a Proyectos → Nuevo proyecto. Escribe un título de 10 o más caracteres, elige la carrera "Computación", escribe un resumen de 50 o más caracteres y pulsa "Siguiente". Vuelve a Proyectos: el proyecto aparece en Borrador.
4. **E2E-04:** en el detalle de ese proyecto pulsa "Enviar a revisión". Entra como `e2e_coordinador`, abre el proyecto, pulsa "Aprobar" → "Aprobar proyecto". Debe aparecer "Proyecto aprobado correctamente".
5. **E2E-02:** como `e2e_docente`, abre el proyecto aprobado y busca el botón "Monitoreo ambiental: ON/OFF". *Hoy no existe (BUG-21).*
6. **E2E-03:** como `e2e_docente`, agrega a `e2e_estudiante` en la pestaña Participantes. Entra como `e2e_estudiante` y abre el proyecto: no hay botón de monitoreo.
7. **E2E-05:** como `e2e_docente`, pulsa "Iniciar ejecución" y crea una actividad con `e2e_estudiante` como responsable. Como `e2e_estudiante`, abre la actividad, pulsa "Registrar avance" (descripción de 20 o más caracteres y 2 horas) y después "Agregar evidencia" (tipo Fotografía, con un archivo de imagen). El avance aparece Pendiente y la evidencia se ve en la cuadrícula.

## 6. Bugs encontrados

No se corrigió ninguno. Cada uno tiene una prueba automática que lo reproduce.

**Severidad:**
- **Alta:** rompe un permiso o el flujo de estados, o bloquea un criterio del hito.
- **Media:** incumple un criterio de aceptación.
- **Baja:** detalle o validación que el frontend sí controla.

Los pasos de reproducción usan la API con el token del rol indicado.

| ID | Severidad | HU | Descripción | Pasos para reproducir | Prueba |
|---|---|---|---|---|---|
| BUG-01 | **Alta** | HU-11/12 | El campo `estado` se puede escribir en `ProyectoCreateUpdateSerializer`. El responsable se aprueba solo, sin pasar por coordinación. | Como Docente responsable de un proyecto en Borrador: `PATCH /api/v1/proyectos/{id}/` con `{"estado":"APROBADO"}` → 200 y el proyecto queda Aprobado. | `test_it_11_6` |
| BUG-02 | **Alta** | HU-11 | El Directivo puede editar **cualquier** proyecto: `IsCreadorProyecto` incluye a DIRECTIVO y su listado no se filtra por responsable. | Como Directivo: `PATCH /api/v1/proyectos/{id_ajeno}/` con `{"titulo":"x"}` → 200. | `test_it_11_4` |
| BUG-05 | **Alta** | HU-12 | `aprobar` y `rechazar` no comprueban el rol: lo puede hacer cualquier usuario que ve el proyecto, incluido su responsable. La UI oculta el botón, pero la API lo permite. | Con un proyecto En revisión, como su Docente responsable: `POST /api/v1/proyectos/{id}/aprobar/` → 200 y queda Aprobado. Por el código, lo mismo vale para el estudiante participante. | `test_it_12_5` |
| BUG-06 | **Alta** | HU-12 | `cerrar` y `cancelar` no están restringidos al Admin. | Con un proyecto Finalizado, como su Docente responsable: `POST .../cerrar/` → 200. | `test_it_12_8` |
| BUG-12 | **Alta** | HU-24 | Cualquier usuario autenticado lee toda la auditoría, incluidas las IP (`AuditoriaViewSet` solo pide `IsAuthenticated`). | Como Estudiante: `GET /api/v1/auditoria/registros/` → 200 con todos los registros. | `test_it_24_3` |
| BUG-14 | **Alta** | HU-15 | Un estudiante registra avances en actividades de proyectos en los que no participa. | Como Estudiante: `POST /api/v1/avances/` con `actividad` de otro proyecto → 201. | `test_it_15_5` |
| BUG-16 | **Alta** | HU-16 | El estudiante aprueba su propio avance (`aprobar` solo pide `IsAuthenticated`). | Como el Estudiante autor: `POST /api/v1/avances/{id}/aprobar/` → 200 y sube el progreso de la actividad. | `test_it_16_5` |
| BUG-21 | **Alta (bloquea H3)** | HU-18 | **La interfaz no tiene el botón "Monitoreo ambiental: ON/OFF".** `proyectosApi.cambiarMonitoreo` existe, pero ninguna pantalla lo llama. Sin esto no hay forma de activar el monitoreo desde el sistema. | Como Docente responsable, abre el detalle de un proyecto Aprobado: no hay botón de monitoreo (`grep -r cambiarMonitoreo frontend/src` solo encuentra la definición). | `IT-FE-18.6/7/8`, `E2E-02` |
| BUG-03 | Media | HU-09 | El docente puede crear un proyecto con otro docente como responsable (`responsable_id` libre). | Como Docente A: `POST /api/v1/proyectos/` con `responsable_id` del Docente B → 201. | `test_it_09_6` |
| BUG-04 | Media | HU-11 | Un proyecto En revisión (o en un estado posterior) se sigue pudiendo editar por la API. La UI oculta "Editar". | Con un proyecto En revisión, como su responsable: `PATCH /api/v1/proyectos/{id}/` → 200. | `test_it_11_5` |
| BUG-07 | Media | HU-12 | Iniciar, suspender, reanudar, cerrar y cancelar no generan ninguna notificación. | Con un proyecto Aprobado: `POST .../iniciar-ejecucion/` y revisar `/api/v1/alertas/` → sin alertas nuevas. | `test_it_12_9` |
| BUG-09 | Media | HU-14 | Cualquier docente crea actividades en proyectos que no son suyos. | Como Docente B: `POST /api/v1/actividades/` con `proyecto` del Docente A → 201. | `test_it_14_5` |
| BUG-11 | Media | HU-14 | Ningún proceso pasa a Atrasada una actividad Pendiente o En proceso con la fecha de fin vencida, ni siquiera `generar_alertas`. | Crea una actividad Pendiente con `fecha_fin` en el pasado, ejecuta `python manage.py generar_alertas` → sigue Pendiente. | `test_it_14_7` |
| BUG-13 | Media | HU-15 | La API no valida la descripción (20 a 500 caracteres), las horas en incrementos de 0,5 ni las acciones correctivas cuando hay dificultades. | `POST /api/v1/avances/` con `descripcion:"Muy corto"`, `horas_invertidas:"1.3"` o `dificultades` sin `acciones_correctivas` → 201. | `test_it_15_2/3/4` |
| BUG-17 | Media | HU-16 | Al **aprobar** un avance no se notifica al estudiante (solo se notifica al rechazar). | Aprueba un avance como Docente y revisa las alertas del estudiante → no hay alerta nueva. | `test_it_16_6` |
| BUG-18 | Media | HU-17 | La API acepta evidencias de más de 10 MB. | `POST /api/v1/evidencias/` (multipart) con un archivo de 10 MB + 1 byte → 201. | `test_it_17_4` |
| BUG-19 | Media | HU-17 | La evidencia no guarda su autor: el autor no puede eliminarla (403) y un Coordinador que no es autor sí puede (204). | Como el Estudiante que la subió: `DELETE /api/v1/evidencias/{id}/` → 403. Como Coordinador → 204. | `test_it_17_6/7` |
| BUG-20 | Media | HU-08 | La lista de proyectos no muestra el indicador de monitoreo ON/OFF ni permite filtrar por él. | Abre Proyectos como Coordinador: no hay columna ni filtro de monitoreo. | `IT-FE-08.6` |
| BUG-08 | Baja | HU-08 | La API no admite el filtro `monitoreo_activo`: lo ignora y devuelve todos los proyectos. | `GET /api/v1/proyectos/?monitoreo_activo=true` → incluye proyectos en OFF. | `test_it_08_3` |
| BUG-10 | Baja | HU-14 | El docente responsable no puede eliminar sus actividades (solo el Coordinador o el Admin). | Como el responsable: `DELETE /api/v1/actividades/{id}/` → 403. | `test_it_14_6` |
| BUG-15 | Baja | HU-16 | La API permite rechazar un avance sin motivo o con un motivo de menos de 10 caracteres (la UI sí lo exige). | `POST /api/v1/avances/{id}/rechazar/` con `{"motivo":"Mal"}` → 200. | `test_it_16_4` |

### Observaciones (no son fallos de una prueba)

- **OBS-01.** Cinco pruebas antiguas de `usuarios/tests.py` (mayo de 2026) **fallan desde antes de esta tarea**: `test_create_proyecto`, `test_enviar_revision`, `test_create_actividad`, `test_create_avance` y `test_dashboard`. Esperan que el Coordinador cree proyectos y actividades, cosa que contradice HU-09 y `IsCreadorProyecto`, y llaman a una ruta de reportes que ya no existe. Hay que actualizarlas o eliminarlas; no se tocaron.
- **OBS-02.** El componente `Modal` no declara `role="dialog"` ni `aria-modal`. Un lector de pantalla no lo anuncia como diálogo. Es un tema de accesibilidad.
- **OBS-03.** En el detalle del proyecto, "Suspender" y "Reanudar" solo se muestran al Coordinador y al Admin, pero HU-12 dice que los hace el responsable. La API sí se lo permite al responsable. Esto se vio leyendo el código y falta confirmarlo con el equipo.
- **OBS-04.** HU-18 pide que con ON aparezcan las pestañas Dispositivos, Mediciones, Alertas y Dashboard. Hoy la pestaña Dispositivos se ve siempre (con OFF muestra un aviso) y las otras tres son del M3 y del M4 (Sprints 5 y 6). No se cuentan contra H3.
- **OBS-05.** `npm run lint` no funciona en el repositorio: ESLint 9 no encuentra `eslint.config.js`. Pasaba antes de esta tarea.

## 7. Cómo ejecutar las pruebas

Desde la raíz del repositorio, con el entorno virtual activo (`python -m venv .venv` y `pip install -r requirements.txt -r auth_service/requirements.txt`):

```bash
# Backend: solo las pruebas nuevas del M1
python manage.py test proyectos.tests_integracion_m1 seguimiento.tests_integracion_m1

# Backend: todo (incluye las de HU-18 y del M2 que ya existían)
python manage.py test

# auth-service
cd auth_service && python manage.py test
```

Frontend (carpeta `frontend/`, después de `npm install`):

```bash
npm test                      # Vitest: integración con MSW
npm run test:watch            # modo observación

npx playwright install chromium   # una sola vez
npm run test:e2e              # Playwright: levanta auth-service, API y Vite solos
npx playwright show-report e2e/.tmp/reporte
```

`npm run test:e2e` busca Python en `../.venv`. Para usar otro intérprete, define `E2E_PYTHON`. Para
cambiar la contraseña ficticia de las cuentas, define `E2E_PASSWORD`. Los puertos 8000, 8001 y 5173
deben estar libres.

## 8. Resumen y Definición de Terminado para H3

- **105 pruebas nuevas** (73 de integración del backend, 27 de integración del frontend y 5 de aceptación E2E): **78 pasan** y **27 documentan un bug** (21 bugs distintos, BUG-01 a BUG-21).
- Las pruebas que ya existían siguen igual: auth-service 121 de 121; API principal 117 de 122, con 5 fallas antiguas (OBS-01).
- Lo que funciona de punta a punta: crear un proyecto y verlo en la lista, el flujo de revisión y aprobación, actividades y participantes, avances con evidencia, la auditoría de las acciones y **todo el backend de HU-18** (permisos, reglas de estado, auditoría, notificaciones y el rechazo de mediciones con OFF).

**Veredicto: el Módulo 1 NO cumple todavía la Definición de Terminado del hito H3.**

1. **El hito es "proyectos + ON/OFF" y el ON/OFF no se puede usar desde la interfaz (BUG-21).** El backend está listo y probado, pero falta el botón en el detalle y el indicador en la lista (BUG-20).
2. **Hay 7 bugs de severidad Alta en permisos y flujo de estados** (BUG-01, 02, 05, 06, 12, 14 y 16). Con ellos un docente puede aprobarse su propio proyecto, un estudiante puede aprobar su propio avance y cualquiera puede leer la auditoría. HU-07 exige que los permisos se validen en el backend y no solo ocultando botones.

**Para cerrar H3 se recomienda:** implementar el botón ON/OFF y el indicador (BUG-21 y BUG-20), corregir
los 7 bugs de severidad Alta y quitar la marca de fallo esperado de sus pruebas, que entonces deben
pasar. Los bugs de severidad Media y Baja pueden pasar al backlog del Sprint 4 con su prueba ya
escrita.
