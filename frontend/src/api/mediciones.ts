import axios from 'axios'
import client from './client'
import { API } from '@/config/api'
import type { ApiResponse, PaginatedResponse } from '@/types/common'
import type { Medicion } from '@/types/iot'

/** Parámetros del histórico de mediciones (Módulo 3). `desde`/`hasta`: ISO 8601 o AAAA-MM-DD. */
export interface MedicionesParams {
  desde?: string
  hasta?: string
  page?: number
  page_size?: number
  /** `false`: no contar todo el historial cuando solo interesa la última lectura. */
  contar?: false
}

/** Dónde se lee el historial. Sin `url`, en la API de proyectos; con `url`, en el servicio IoT. */
interface Acceso {
  url: string | null
  token: string | null
  vigencia: number | null
}

type Opciones = { signal?: AbortSignal }

const MARGEN_MS = 60_000
/** Cliente aparte: la sesión del usuario nunca se envía al servicio IoT, solo el pase de lectura. */
const servicioIoT = axios.create({ timeout: 20_000 })
const accesos = new Map<number, { acceso: Promise<Acceso>; vence: number }>()

function pedirAcceso(id: number): Promise<Acceso> {
  const guardado = accesos.get(id)
  if (guardado && Date.now() < guardado.vence) return guardado.acceso

  const acceso = client
    .get<ApiResponse<Acceso>>(API.IOT.ACCESO_MEDICIONES(id))
    .then(({ data }) => {
      accesos.set(id, { acceso, vence: Date.now() + (data.data.vigencia ?? 900) * 1000 - MARGEN_MS })
      return data.data
    })
    .catch((error) => {
      accesos.delete(id)
      // API todavía sin el servicio IoT (la web se publica antes): el historial sigue en ella.
      if (axios.isAxiosError(error) && error.response?.status === 404) return { url: null, token: null, vigencia: null }
      throw error
    })
  // Las consultas simultáneas comparten la misma petición de acceso.
  accesos.set(id, { acceso, vence: Infinity })
  return acceso
}

/** Histórico de mediciones del dispositivo (paginado, más recientes primero). */
export async function consultarMediciones(id: number, params?: MedicionesParams, opciones?: Opciones) {
  const leer = async () => {
    const { url, token } = await pedirAcceso(id)
    return url
      ? servicioIoT.get<PaginatedResponse<Medicion>>(url, { params, ...opciones, headers: { Authorization: `Bearer ${token}` } })
      : client.get<PaginatedResponse<Medicion>>(API.IOT.MEDICIONES(id), { params, ...opciones })
  }
  try {
    return await leer()
  } catch (error) {
    // 401 del servicio IoT: el pase venció (p. ej. equipo suspendido). Se pide otro una sola vez.
    const vencido = axios.isAxiosError(error) && error.response?.status === 401 && accesos.has(id)
    if (!vencido) throw error
    accesos.delete(id)
    return leer()
  }
}
