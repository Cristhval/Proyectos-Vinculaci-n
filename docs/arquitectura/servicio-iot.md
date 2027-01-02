# Servicio IoT independiente (AWS)

Las mediciones del ESP32 se reciben y se guardan en un servicio propio en AWS, separado de la API de
proyectos. El cambio se activa con variables de entorno; sin ellas, todo sigue con el proveedor `propio`.

## Cómo queda separado

```mermaid
flowchart LR
    E[ESP32] -- medición + token del equipo --> G[API Gateway]
    W[Web<br/>Vercel] -- pase de lectura --> G
    G --> L[Lambda<br/>vinculacion-iot]
    L --> D[(DynamoDB<br/>mediciones)]
    W -- pide el pase --> P[API de proyectos<br/>Render]
    P -- altas, bajas, tokens y monitoreo --> G
    P --> B[(PostgreSQL<br/>proyectos)]
```

| Pieza | Responsabilidad |
|---|---|
| Servicio IoT (`servicio_iot/`) | Valida al equipo, recibe mediciones, limita los envíos y entrega el historial |
| API de proyectos (`iot/`) | Registra equipos, decide quién ve cada proyecto y firma los pases de lectura |
| Web | Pide un pase a la API de proyectos y lee el historial directo del servicio IoT |

- Si Render se cae o está suspendido, el ESP32 sigue enviando y no se pierde ninguna medición.
- El ESP32 ya no despierta a Render ni a PostgreSQL con cada envío.
- El token del equipo no cambia: los dos lados solo conocen su hash SHA-256.
- El pase de lectura dura 15 minutos y sirve para un solo equipo. La sesión del usuario nunca se envía a AWS.
- Las dos partes comparten `IOT_SERVICIO_CLAVE`. Con ella se firman los pases; la clave no viaja por la red.
- Si AWS no responde, dar de baja un equipo, regenerar su token o cambiar el monitoreo devuelve 503 y no cambia nada.

## Patrones de diseño

| Patrón | Dónde | Para qué |
|---|---|---|
| Strategy | `ServicioMediciones` (`iot/servicio_mediciones.py`) | Mediciones en esta API o en AWS |
| Factory | `FabricaServicioMediciones` | Elige la estrategia según `IOT_PROVEEDOR` |
| Observer | `iot/sincronizacion.py` | Copia a AWS cada alta, baja, cambio de token o de monitoreo |
| Repository | `RepositorioIoT` (`servicio_iot/src/repositorio.py`) | Aísla DynamoDB de las reglas |

## Límites y costo

| Límite | Valor |
|---|---|
| Por equipo | 1 medición cada 30 s, comprobado en DynamoDB |
| Todo el servicio | 10 peticiones por segundo sostenidas, ráfagas de hasta 200 |
| Ejecuciones a la vez | 100 como máximo |
| Registros | Se borran a los 14 días |

Un ESP32 que envía cada 5 minutos hace unas 8 640 peticiones al mes, menos de 0,10 dólares.

En las pruebas de carga con JMeter, pasar de esos límites devuelve 429 o 503. Con 200 peticiones, repártelas en
unos segundos (*ramp-up*) y usa `GET /salud` o el historial: el envío de un mismo equipo responde 429 antes de 30 s.

## Activarlo

### 1. Publicar en AWS

En [CloudShell](https://us-east-2.console.aws.amazon.com/cloudshell/home?region=us-east-2), región us-east-2:

```bash
cd ~ && git clone https://github.com/AlexanderSanchezCS/Proyectos-Vinculaci-n.git
cd ~/Proyectos-Vinculaci-n/servicio_iot
[ -s ~/clave-iot.txt ] || (umask 077; python3 -c "import secrets; print(secrets.token_hex(32))" > ~/clave-iot.txt)
sam deploy --template-file template.yaml --stack-name vinculacion-iot --region us-east-2 \
  --resolve-s3 --capabilities CAPABILITY_IAM --parameter-overrides ClaveServicio=$(cat ~/clave-iot.txt)
```

Mientras el cambio no esté en `main`, clona la rama: `git clone -b feature/iot-aws …`.

Al final muestra la dirección del servicio (`Url`). `<Url>/salud` debe responder «Servicio IoT en línea».
**La clave es un secreto**: queda en `~/clave-iot.txt` y solo se pega en Render. No la subas al repositorio ni la envíes por chat.

### 2. Conectar la API de proyectos

En Render, servicio `vinculacion-api`:

| Variable | Valor |
|---|---|
| `IOT_PROVEEDOR` | `aws` |
| `IOT_SERVICIO_URL` | la `Url` del paso 1 |
| `IOT_SERVICIO_CLAVE` | el contenido de `~/clave-iot.txt` |

El comando de construcción debe terminar en `&& python manage.py exportar_iot` (ya está en `render.yaml`).
Copia los equipos y el historial, y se puede repetir. Publica antes la web en Vercel: funciona con los dos proveedores.

### 3. Cambiar la dirección en el ESP32

En `config.h`, cambia solo `API_URL` y vuelve a cargar el programa:

```cpp
#define API_URL "<Url>/api/v1/iot/mediciones/"
```

Un equipo con la dirección anterior sigue funcionando: la API de proyectos reenvía sus mediciones a AWS.

### Volver atrás

Pon `IOT_PROVEEDOR=propio` en Render, vuelve a desplegar y devuelve la dirección anterior al ESP32.
Las mediciones recibidas en AWS se quedan allí; no se copian de vuelta a PostgreSQL.

Para borrar el servicio: `sam delete --stack-name vinculacion-iot --region us-east-2`. La tabla se conserva a propósito.

## Probar sin una cuenta de AWS

```bash
pip install -r servicio_iot/requirements-dev.txt
cd servicio_iot && python -m unittest       # reglas, permisos y límites
cd ../frontend && npm run test:e2e:iot      # recorrido completo en el navegador
```
