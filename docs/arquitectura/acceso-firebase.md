# Inicio de sesión con Firebase Authentication

El inicio de sesión lo administra un servicio de nube (Firebase Authentication, de Google) y ya no
la aplicación. El cambio se activa con variables de entorno; sin ellas, todo sigue con el proveedor `propio`.

## Cómo queda separado

```mermaid
flowchart LR
    U[Usuario] --> F[Frontend<br/>Vercel]
    F -- correo y contraseña --> G[Firebase Authentication<br/>Google]
    G -- token firmado con el rol --> F
    F -- token --> P[API de proyectos<br/>Render]
    F -- token --> A[auth-service<br/>Render]
    A -- altas, roles, bajas --> G
    G -. claves públicas .-> P
```

| Pieza | Responsabilidad |
|---|---|
| Firebase Authentication | Guarda las contraseñas, inicia y renueva sesiones, firma los tokens |
| `auth-service` | Solicitudes de acceso, cédula, roles, recuperación de contraseña y auditoría |
| API de proyectos | Comprueba la firma y el rol del token. No conoce contraseñas ni guarda secretos de Firebase |

- La contraseña va del navegador a Google. Al iniciar sesión no pasa por ningún servidor del proyecto.
- Si `auth-service` se cae, se puede seguir entrando.
- Cada usuario conserva su número (`uid` de Firebase = id de la cuenta = `Usuario.auth_uid`), y con él sus proyectos.
- Un usuario de Firebase sin rol no entra. El rol solo lo asigna `auth-service`.
- Al cambiar un rol o desactivar una cuenta, el token ya emitido sigue valiendo en la API de proyectos hasta que vence (1 hora como máximo).

## Patrones de diseño

| Patrón | Dónde | Para qué |
|---|---|---|
| Strategy | `ValidadorTokens` (`usuarios/tokens.py`) | La API valida tokens propios o de Firebase |
| Strategy | `DirectorioIdentidad` (`auth_service/cuentas/servicios/identidad.py`) | Dónde se guardan contraseñas y sesiones |
| Strategy | `ProveedorSesion` (`frontend/src/lib/sesion/`) | Cómo inicia, renueva y cierra sesión la web |
| Factory | `FabricaValidadores`, `obtener_directorio()`, `proveedorSesion()` | Eligen la estrategia según la configuración |
| Observer | Señales de `Cuenta` | Copian a Firebase cada alta, cambio o baja |

Para usar otro proveedor (por ejemplo, AWS Cognito) se añade una estrategia en cada pieza.

## Activarlo

### 1. Crear el proyecto en Firebase

1. En <https://console.firebase.google.com/>, crea un proyecto. Google Analytics no hace falta. Deja el plan **Spark** (gratis).
2. **Authentication → Comenzar → Método de acceso**: habilita **Correo electrónico/contraseña** (sin "vínculo del correo electrónico").
3. **Authentication → Configuración → Acciones del usuario**: desmarca **Habilitar creación (registro)**. Las cuentas las crea `auth-service`.
4. **Configuración del proyecto → General → Tus apps → Web**: registra una app y copia `apiKey` y `projectId`. Son públicos.
5. **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada**: descarga un JSON.
   **Es un secreto**: no lo subas al repositorio ni lo envíes por chat.

### 2. Variables de entorno

| Servicio | Variable | Valor |
|---|---|---|
| Render, `vinculacion-auth` | `AUTH_PROVEEDOR` | `firebase` |
| Render, `vinculacion-auth` | `FIREBASE_PROJECT_ID` | `projectId` |
| Render, `vinculacion-auth` | `FIREBASE_SERVICE_ACCOUNT` | contenido completo del JSON |
| Render, `vinculacion-api` | `AUTH_PROVEEDOR` | `firebase` |
| Render, `vinculacion-api` | `FIREBASE_PROJECT_ID` | `projectId` |
| Vercel | `VITE_AUTH_PROVEEDOR` | `firebase` |
| Vercel | `VITE_FIREBASE_API_KEY` | `apiKey` |
| Vercel | `VITE_FIREBASE_PROJECT_ID` | `projectId` |

Activa primero `vinculacion-auth`, luego `vinculacion-api` y al final Vercel, que necesita un nuevo despliegue.
Durante esos minutos no se podrá iniciar sesión.

### 3. Copiar las cuentas

El comando de construcción de `vinculacion-auth` debe terminar en `&& python manage.py exportar_firebase`
(ya está en `render.yaml`). Copia cada cuenta con su número, rol y estado, y se puede repetir.

Las contraseñas no se copian: Django usa más rondas de hash de las que Firebase admite. Cada persona crea la
suya con **¿Olvidaste tu contraseña?**. Las cuentas de demostración reciben la de `SEED_<ROL>_PASSWORD`.
Define al menos `SEED_ADMIN_PASSWORD`; el administrador puede fijar las demás desde la web.

### Volver atrás

Pon `propio` en `AUTH_PROVEEDOR` (los dos servicios) y en `VITE_AUTH_PROVEEDOR`, y vuelve a desplegar.
Las contraseñas anteriores siguen guardadas, salvo las de quienes la cambiaron o se registraron con Firebase activo:
esas personas tendrán que restablecerla.

## Qué cambia para los usuarios

- Entran con su correo, ya no con el nombre de usuario.
- Crean una contraseña nueva una vez.
- El inicio de sesión ya no muestra reCAPTCHA; el registro y la recuperación lo conservan.

## Probar sin un proyecto de Firebase

```bash
cd frontend && npm run test:e2e:firebase
```

Levanta el emulador oficial de Firebase y los servicios en local con bases temporales, y prueba los cinco roles,
el rechazo de cuentas sin rol, la renovación de la sesión y la desactivación de cuentas. Las capturas quedan en
`frontend/e2e-firebase/.tmp/capturas/`.
