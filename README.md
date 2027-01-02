<div align="center">

# Sistema de Vinculación con la Sociedad · UNL

**Plataforma web para gestionar los proyectos de vinculación de la Universidad Nacional de Loja,<br>con monitoreo ambiental IoT en tiempo real.**

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Django](https://img.shields.io/badge/Django-6.0-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/)
[![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![ESP32](https://img.shields.io/badge/IoT-ESP32-E7352C?logo=espressif&logoColor=white)](firmware/esp32_sensores)
[![Licencia](https://img.shields.io/badge/Licencia-Todos%20los%20derechos%20reservados-lightgrey)](LICENSE)

[**Ver la aplicación**](https://vinculacion-unl.vercel.app/) ·
[Documentación de la API](https://vinculacion-api-bqoh.onrender.com/api/docs/) ·
[Manual de usuario](docs/manual-usuario/README.md) ·
[Guía del desarrollador](docs/guia-desarrollador/README.md)

<img src="docs/capturas/inicio.webp" alt="Página de inicio del Sistema de Vinculación de la UNL" width="100%">

</div>

## Contenido

[Qué es](#qué-es) ·
[Funcionalidades](#funcionalidades) ·
[Capturas](#capturas) ·
[Arquitectura](#arquitectura) ·
[Tecnologías](#tecnologías) ·
[Instalación](#instalación) ·
[Variables de entorno](#variables-de-entorno) ·
[Monitoreo IoT](#monitoreo-iot) ·
[API](#api) ·
[Pruebas](#pruebas) ·
[Despliegue](#despliegue) ·
[Estructura del repositorio](#estructura-del-repositorio) ·
[Estado del proyecto](#estado-del-proyecto) ·
[Documentación](#documentación) ·
[Contribuir](#contribuir) ·
[Equipo](#equipo) ·
[Licencia](#licencia)

## Qué es

El sistema reúne en un solo lugar el ciclo de vida de los proyectos de vinculación: formulación, revisión, aprobación, ejecución, seguimiento y cierre. También gestiona los convenios con otras instituciones y registra quién hizo cada cambio.

Los proyectos que lo necesitan pueden activar el **monitoreo ambiental**: un ESP32 con sensores envía temperatura, humedad y CO₂, y el equipo del proyecto consulta las lecturas desde la web.

## Funcionalidades

| Área | Qué permite |
|:--|:--|
| **Proyectos** | Formular con marco lógico, enviar a revisión, aprobar, ejecutar, suspender y cerrar. Incluye objetivos, indicadores, actividades, participantes, presupuesto y anexos. |
| **Seguimiento** | Registrar avances por actividad, subir evidencias, elaborar informes (con borrador asistido por IA opcional) y recibir alertas. |
| **Convenios** | Administrar instituciones, convenios, compromisos y productos. |
| **Monitoreo IoT** | Registrar dispositivos, ver su estado de conexión, consultar lecturas e historial y exportarlos a CSV. |
| **Acceso** | Iniciar sesión con contraseña y reCAPTCHA o con Google, GitHub y Facebook, verificar el correo, recuperar la contraseña y aprobar solicitudes de acceso. |
| **Reportes** | Consultar paneles por rol y exportar a PDF y Excel. |
| **Auditoría** | Revisar el registro de las acciones realizadas en el sistema. |
| **Formatos** | Descargar los formatos institucionales de la UNL. |

### Roles

| Rol | Responsabilidad principal |
|:--|:--|
| `ADMIN` | Administra usuarios, instituciones, auditoría y todo el sistema. |
| `COORDINADOR` | Revisa y aprueba proyectos, gestiona convenios y supervisa el seguimiento. |
| `DOCENTE` | Formula y dirige proyectos, y registra avances. |
| `DIRECTIVO` | Consulta el estado de los proyectos y los convenios. |
| `ESTUDIANTE` | Participa en actividades y sube evidencias. |

## Capturas

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/panel-administracion.webp" alt="Panel de administración con indicadores y gráficos"><br><br><b>Panel de administración.</b> Indicadores y actividad del sistema.</td>
    <td width="50%"><img src="docs/capturas/proyectos.webp" alt="Listado de proyectos con filtros por estado y tipo"><br><br><b>Proyectos.</b> Listado con búsqueda, filtros y estado.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/monitoreo-tiempo-real.webp" alt="Monitoreo en tiempo real de temperatura, humedad y CO₂"><br><br><b>Monitoreo en tiempo real.</b> Última lectura del dispositivo.</td>
    <td width="50%"><img src="docs/capturas/monitoreo-historial.webp" alt="Gráficos del historial de temperatura y humedad"><br><br><b>Historial.</b> Evolución por rango de fechas y exportación a CSV.</td>
  </tr>
</table>

<sub>Las capturas usan datos de demostración.</sub>

## Arquitectura

El sistema se divide en tres aplicaciones que se despliegan por separado: el frontend, la API principal y el servicio de autenticación. Los dos servicios de backend tienen bases de datos independientes.

```mermaid
flowchart LR
    U([Usuario]) --> F["Frontend<br/>React + Vite"]
    E["ESP32<br/>DHT11 · MQ-135"] -->|"HTTPS + token de dispositivo"| P
    F -->|"Inicio de sesión y cuentas"| A["auth-service<br/>Django"]
    F -->|"REST + JWT"| P["API principal<br/>Django REST Framework"]
    A --> DA[("Base de cuentas")]
    P --> DP[("Base principal")]
    A -.->|"Clave pública RS256"| P
    A --> X["reCAPTCHA · OAuth · Correo"]
```

- **`auth-service`** guarda las contraseñas y firma los JWT con una clave privada.
- **La API principal** valida esos tokens con la clave pública, sin consultar al servicio en cada petición.
- **El ESP32** usa un token propio por dispositivo. El servidor solo almacena su hash SHA-256.

<details>
<summary><b>Ciclo de vida de un proyecto</b></summary>

```mermaid
stateDiagram-v2
    [*] --> BORRADOR
    BORRADOR --> EN_REVISION: enviar a revisión
    EN_REVISION --> BORRADOR: rechazar
    EN_REVISION --> APROBADO: aprobar
    APROBADO --> EN_EJECUCION: iniciar
    EN_EJECUCION --> EN_SUSPENSION: suspender
    EN_SUSPENSION --> EN_EJECUCION: reanudar
    EN_EJECUCION --> FINALIZADO: finalizar
    FINALIZADO --> CERRADO: cerrar
    CERRADO --> [*]
```

Un proyecto también puede pasar a `CANCELADO` desde cualquier estado, salvo `CERRADO`.

</details>

Las mediciones pueden recibirse en un **servicio IoT independiente en AWS** (Lambda y DynamoDB), sin pasar por la API principal. Ver [Servicio IoT](docs/arquitectura/servicio-iot.md).

Más detalle en [Arquitectura del sistema](docs/arquitectura/README.md) y [Módulo de acceso](docs/arquitectura/modulo-acceso.md).

## Tecnologías

| Capa | Herramientas |
|:--|:--|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Zustand, React Router, React Hook Form, ApexCharts |
| **Backend** | Python, Django 6, Django REST Framework, SimpleJWT, drf-spectacular, Authlib |
| **Datos** | SQLite en desarrollo, PostgreSQL en producción |
| **IoT** | ESP32, Arduino (C++), DHT11, MQ-135 |
| **Pruebas** | Django Test, Vitest, Testing Library, MSW, Playwright |
| **Infraestructura** | Vercel, Render, Docker |

## Instalación

### Requisitos

- Python 3.12 o superior
- Node.js 20 o superior
- Git

Se necesitan **tres terminales**, una por aplicación.

### 1. Clonar el repositorio e instalar el backend

```bash
git clone https://github.com/AlexanderSanchezCS/Proyectos-Vinculaci-n.git
cd Proyectos-Vinculaci-n

python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r auth_service/requirements.txt

cp .env.example .env
cp auth_service/.env.example auth_service/.env
cp frontend/.env.example frontend/.env
```

### 2. Generar las claves de los tokens

```bash
python auth_service/manage.py generar_claves
```

El comando imprime tres variables. Reemplace con ellas las líneas vacías que ya existen en cada archivo:

| Variable | Archivo |
|:--|:--|
| `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY` | `auth_service/.env` |
| `AUTH_PUBLIC_KEY` | `.env` |

> [!IMPORTANT]
> Sin este paso el inicio de sesión funciona, pero la API principal rechaza los tokens.

### 3. Iniciar el servicio de autenticación (terminal 1)

```bash
cd auth_service
python manage.py migrate
python manage.py sembrar_cuentas   # crea una cuenta de prueba por rol, salvo DIRECTIVO
python manage.py runserver 8001
```

### 4. Iniciar la API principal (terminal 2)

Active el entorno virtual y, desde la raíz del repositorio, ejecute:

```bash
python manage.py migrate
python manage.py seed_proyectos_demo   # opcional: proyectos de ejemplo
python manage.py runserver 8000
```

### 5. Iniciar el frontend (terminal 3)

```bash
cd frontend
npm install
npm run dev
```

Abra <http://localhost:5173> e inicie sesión con una de las [cuentas de demostración](auth_service/README.md#correr-en-local).

| Aplicación | Dirección local |
|:--|:--|
| Frontend | <http://localhost:5173> |
| API principal (Swagger) | <http://localhost:8000/api/docs/> |
| Servicio de autenticación (estado) | <http://localhost:8001/salud/> |

> [!NOTE]
> Use el puerto 5173 para el frontend. Con otro puerto, CORS bloquea las peticiones salvo que lo agregue a la configuración.

<details>
<summary><b>Alternativa con Docker</b></summary>

Prepare los archivos `.env` y las claves con los pasos 1 y 2. Después cree `frontend/.env.production.local` para que el frontend use los servicios locales y no los de producción:

```dotenv
VITE_API_URL=/api/v1
VITE_AUTH_URL=http://localhost:8001/api/auth
VITE_RECAPTCHA_SITE_KEY=
```

Levante los servicios y abra <http://localhost>:

```bash
docker compose up --build
```

</details>

## Variables de entorno

Cada aplicación tiene una plantilla con valores para desarrollo: [`.env.example`](.env.example), [`auth_service/.env.example`](auth_service/.env.example) y [`frontend/.env.example`](frontend/.env.example). Las más importantes son:

| Variable | Aplicación | Uso |
|:--|:--|:--|
| `SECRET_KEY` | API y auth | Clave secreta de Django, distinta en cada servicio |
| `DEBUG` | API y auth | `False` en producción |
| `DATABASE_URL` | API y auth | Conexión a PostgreSQL. Sin ella se usa SQLite |
| `AUTH_PUBLIC_KEY` | API | Clave pública para validar los JWT |
| `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` | auth | Par de claves para firmar los JWT |
| `RECAPTCHA_SECRET_KEY` | auth | Verificación de reCAPTCHA v2 |
| `EMAIL_EMISOR` | auth | `consola`, `gmail` o `brevo` |
| `ANTHROPIC_API_KEY` | API | Opcional: borradores de informes con IA |
| `VITE_API_URL`, `VITE_AUTH_URL` | Frontend | Direcciones de los dos servicios |

> [!WARNING]
> No suba archivos `.env` ni `config.h` al repositorio: contienen claves y contraseñas. Ambos están en `.gitignore`.

La configuración de Google, GitHub, Facebook y el correo se explica en la [guía de `auth-service`](auth_service/README.md#credenciales-externas).

## Monitoreo IoT

1. Active el **monitoreo ambiental** en un proyecto aprobado o en ejecución.
2. En la pestaña **Dispositivos**, registre el equipo y copie el token. Se muestra una sola vez.
3. En `firmware/esp32_sensores/`, copie `config.example.h` como `config.h` y complete el Wi-Fi, la dirección de la API y el token.
4. Cargue `esp32_sensores.ino` con Arduino IDE. Las conexiones y la calibración están al inicio del archivo.

| Sensor | Variable | Pin por defecto |
|:--|:--|:--|
| DHT11 | Temperatura y humedad | GPIO 4 |
| MQ-135 | CO₂ aproximado | GPIO 34, con divisor de tensión |

Si se pierde el Wi-Fi, el equipo guarda hasta 30 lecturas y las envía al reconectarse.

**¿No tiene el hardware?** Use el simulador, que solo necesita Python:

```bash
export IOT_DEVICE_TOKEN='dv_...'      # PowerShell: $env:IOT_DEVICE_TOKEN='dv_...'
python scripts/simulador_esp32.py
```

Más detalle en [Módulo de dispositivos](docs/m2-dispositivos/README.md).

## API

La documentación interactiva se genera con OpenAPI y está en `/api/docs/` (Swagger) y `/api/redoc/` (ReDoc).

| Método | Ruta | Descripción |
|:--|:--|:--|
| `POST` | `/api/auth/login/` | Iniciar sesión (`auth-service`) |
| `POST` | `/api/auth/refresh/` | Renovar el token (`auth-service`) |
| `GET` `POST` | `/api/v1/proyectos/` | Listar y crear proyectos |
| `GET` `POST` | `/api/v1/convenios/` | Listar y crear convenios |
| `GET` `POST` | `/api/v1/avances/` | Listar y registrar avances |
| `GET` `POST` | `/api/v1/proyectos/{id}/dispositivos/` | Listar y registrar dispositivos |
| `GET` | `/api/v1/dispositivos/{id}/mediciones/` | Consultar el historial de mediciones |
| `POST` | `/api/v1/iot/mediciones/` | Enviar una medición desde el dispositivo |

Los usuarios se autentican con `Authorization: Bearer <jwt>` y los dispositivos con `Authorization: Device <token>`. Cada dispositivo puede enviar una medición cada 30 segundos.

## Pruebas

```bash
# API principal, desde la raíz
python manage.py test

# Servicio de autenticación
cd auth_service && python manage.py test

# Frontend
cd frontend && npm test

# Extremo a extremo: levanta los tres servicios (libere antes los puertos 8000, 8001 y 5173)
cd frontend
npx playwright install chromium    # solo la primera vez
npm run test:e2e
```

Ejecute cada bloque desde la raíz del repositorio. GitHub Actions ejecuta todas estas pruebas en cada pull request hacia `main` ([flujo de trabajo](.github/workflows/pruebas.yml)). Los resultados y los errores conocidos del módulo 1 están en el [informe de pruebas](docs/pruebas/m1-informe-pruebas.md).

## Despliegue

| Componente | Plataforma | Dirección |
|:--|:--|:--|
| Frontend | Vercel | <https://vinculacion-unl.vercel.app> |
| API principal | Render | <https://vinculacion-api-bqoh.onrender.com> |
| Servicio de autenticación | Render | <https://vinculacion-auth-bqoh.onrender.com> |

La configuración está en [`vercel.json`](vercel.json) y [`render.yaml`](render.yaml). El plan gratuito de Render suspende los servicios sin uso, así que la primera visita puede tardar cerca de un minuto.

## Estructura del repositorio

```text
.
├── proyecto_vinculacion_universidad/   Configuración de la API principal
├── core/                 Permisos, middleware y utilidades compartidas
├── usuarios/             Perfiles, carreras y validación de tokens
├── proyectos/            Proyectos, actividades y marco lógico
├── convenios/            Convenios e instituciones
├── seguimiento/          Avances, evidencias, informes y alertas
├── iot/                  Dispositivos y mediciones
├── reportes/             Paneles y estadísticas
├── auditoria/            Registro de acciones
├── formatos/             Formatos institucionales
├── auth_service/         Servicio de autenticación independiente
├── servicio_iot/         Servicio IoT independiente (AWS Lambda y DynamoDB)
├── frontend/             Aplicación web en React
├── firmware/             Programa del ESP32
├── scripts/              Simulador del ESP32 y verificación de rutas
└── docs/                 Documentación técnica y de usuario
```

## Estado del proyecto

| Módulo | Alcance | Estado |
|:--|:--|:--|
| **M1** | Gestión de proyectos | Implementado, con correcciones pendientes |
| **M2** | Dispositivos IoT | Implementado |
| **M3** | Monitoreo y alertas ambientales | En desarrollo: ya funcionan las lecturas y el historial; faltan las alertas por umbral |
| **M4** | Panel ambiental | Planificado |
| **M5** | Geolocalización | Planificado |

Las tareas técnicas abiertas están en [Pendientes](docs/pendientes.md) y los cambios por versión, en el [historial de cambios](CHANGELOG.md).

## Documentación

| Documento | Contenido |
|:--|:--|
| [Manual de usuario](docs/manual-usuario/README.md) | Uso del sistema según el rol |
| [Guía del desarrollador](docs/guia-desarrollador/README.md) | Entorno, estándares y comandos |
| [Arquitectura](docs/arquitectura/README.md) | Módulos, estados y patrones de diseño |
| [Módulo de acceso](docs/arquitectura/modulo-acceso.md) | Flujos de autenticación y seguridad |
| [Servicio IoT](docs/arquitectura/servicio-iot.md) | Separación de las mediciones en AWS, límites y activación |
| [Módulo de dispositivos](docs/m2-dispositivos/README.md) | API, firmware y simulador IoT |
| [Referencia de la API](docs/api/README.md) | Endpoints y ejemplos |
| [Documentación del proyecto](docs/documentacion-proyecto/README.md) | Descripción completa del sistema |

## Contribuir

1. Cree una rama con el prefijo `feature/` o `fix/`.
2. Escriba los commits con el formato [Conventional Commits](https://www.conventionalcommits.org/es/), por ejemplo `feat(iot): agregar filtro por fecha`.
3. Ejecute las pruebas y abra un pull request hacia `main`. GitHub Actions repite las pruebas en cada pull request.

Lea la [guía de contribución](CONTRIBUTING.md) y el [código de conducta](CODE_OF_CONDUCT.md). Para informar una vulnerabilidad, siga la [política de seguridad](SECURITY.md) y no abra un issue público.

## Equipo

Proyecto de la asignatura Procesos de Software, Carrera de Computación, Universidad Nacional de Loja.

- Alexander Sánchez
- Ariel Tandazo
- Jean Encalada
- Cristhian Valverde
- Mateo Rojas

## Licencia

Copyright © 2026 Universidad Nacional de Loja. Todos los derechos reservados. Consulte el archivo [LICENSE](LICENSE).
