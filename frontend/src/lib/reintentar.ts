import axios from 'axios'

/**
 * Esperas (ms) entre reintentos. Tras el primer intento fallido se espera
 * 3, 6, 10 y 15 s antes de cada reintento, pensado para el arranque en frío
 * de los servicios de Render (que pueden tardar hasta ~1 min en despertar).
 * La longitud de la lista define cuántos reintentos hay (aquí, 4).
 */
export const ESPERAS_REINTENTO = [3000, 6000, 10000, 15000] as const

/**
 * Un error merece reintento si es fallo de red, timeout o 5xx.
 * Un 4xx (credenciales inválidas, 429, proveedor no configurado, etc.) NO se
 * reintenta: reintentarlo no cambiaría el resultado.
 */
export function esErrorReintentable(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false
  // Sin respuesta ⇒ fallo de red o timeout (ERR_NETWORK, ECONNABORTED…).
  if (!err.response) return true
  return err.response.status >= 500
}

/** Estados que los gateways (Render) devuelven mientras un servicio despierta. */
const ESTADOS_GATEWAY = [502, 503, 504]

/**
 * Variante estricta para operaciones NO idempotentes (p. ej. el login, cuyo
 * token de reCAPTCHA es de un solo uso): reintenta ante fallo de red, timeout o
 * un 5xx de gateway (502/503/504, típicos del arranque en frío), pero NO ante
 * un 500, que suele señalar un fallo real ya procesado por el servidor.
 */
export function esErrorDeArranque(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false
  if (!err.response) return true
  return ESTADOS_GATEWAY.includes(err.response.status)
}

export interface OpcionesReintento {
  /** Esperas entre reintentos; su longitud define cuántos reintentos hay. */
  esperas?: readonly number[]
  /** Decide si un error justifica reintentar. Por defecto: red, timeout o 5xx. */
  reintentable?: (err: unknown) => boolean
  /** Se invoca antes de cada espera, con el nº de reintento (1..n) y los ms de espera. */
  alReintentar?: (intento: number, esperaMs: number) => void
  /** Permite cancelar la espera y abortar los reintentos (p. ej. al desmontar). */
  senal?: AbortSignal
}

function esperar(ms: number, senal?: AbortSignal): Promise<void> {
  return new Promise((resolver, rechazar) => {
    if (senal?.aborted) {
      rechazar(new DOMException('Cancelado', 'AbortError'))
      return
    }
    const id = setTimeout(() => {
      senal?.removeEventListener('abort', alAbortar)
      resolver()
    }, ms)
    const alAbortar = () => {
      clearTimeout(id)
      rechazar(new DOMException('Cancelado', 'AbortError'))
    }
    senal?.addEventListener('abort', alAbortar, { once: true })
  })
}

/**
 * Ejecuta `operacion` y la reintenta mientras falle con un error reintentable,
 * respetando las esperas configuradas. Devuelve el resultado del primer intento
 * que tenga éxito; si se agotan los reintentos, propaga el último error.
 */
export async function reintentar<T>(
  operacion: () => Promise<T>,
  opciones: OpcionesReintento = {},
): Promise<T> {
  const esperas = opciones.esperas ?? ESPERAS_REINTENTO
  const reintentable = opciones.reintentable ?? esErrorReintentable

  for (let intento = 0; ; intento++) {
    if (opciones.senal?.aborted) throw new DOMException('Cancelado', 'AbortError')
    try {
      return await operacion()
    } catch (err) {
      // Sin reintentos restantes o error no reintentable ⇒ se propaga.
      if (intento >= esperas.length || !reintentable(err)) throw err
      const espera = esperas[intento] ?? 0
      opciones.alReintentar?.(intento + 1, espera)
      await esperar(espera, opciones.senal)
    }
  }
}
