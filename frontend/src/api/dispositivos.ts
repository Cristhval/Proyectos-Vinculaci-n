import client from './client'
import { API } from '@/config/api'
import type { ApiResponse, PaginatedResponse } from '@/types/common'
import type {
  Dispositivo,
  EditarDispositivoDatos,
  Medicion,
  RegistrarDispositivoDatos,
  RespuestaConToken,
} from '@/types/iot'

/** Parámetros del histórico de mediciones (Módulo 3). `desde`/`hasta`: ISO 8601 o AAAA-MM-DD. */
export interface MedicionesParams {
  desde?: string
  hasta?: string
  page?: number
  page_size?: number
}

export const dispositivosApi = {
  /** Dispositivos del proyecto (incluye los dados de baja salvo que se filtre por `activo`). */
  listar: (proyectoId: number, params?: { activo?: 'true' | 'false' }) =>
    client.get<ApiResponse<Dispositivo[]>>(API.IOT.DISPOSITIVOS_PROYECTO(proyectoId), { params }),

  obtener: (id: number) =>
    client.get<ApiResponse<Dispositivo>>(API.IOT.DISPOSITIVO(id)),

  /** Devuelve el token en texto plano una sola vez. */
  registrar: (proyectoId: number, datos: RegistrarDispositivoDatos) =>
    client.post<ApiResponse<RespuestaConToken>>(API.IOT.DISPOSITIVOS_PROYECTO(proyectoId), datos),

  /** Solo nombre y descripción. */
  editar: (id: number, datos: EditarDispositivoDatos) =>
    client.patch<ApiResponse<Dispositivo>>(API.IOT.DISPOSITIVO(id), datos),

  darDeBaja: (id: number) =>
    client.post<ApiResponse<Dispositivo>>(API.IOT.BAJA(id), {}),

  /** Invalida el token anterior y devuelve el nuevo una sola vez. */
  regenerarToken: (id: number) =>
    client.post<ApiResponse<RespuestaConToken>>(API.IOT.REGENERAR_TOKEN(id), {}),

  /** Módulo 3: histórico de mediciones del dispositivo (paginado, más recientes primero). */
  mediciones: (id: number, params?: MedicionesParams, config?: { signal?: AbortSignal }) =>
    client.get<PaginatedResponse<Medicion>>(API.IOT.MEDICIONES(id), { params, ...config }),
}

/** Mensaje del backend tal cual (`{success, message}`), o uno genérico si no llegó respuesta. */
export function mensajeDeError(err: unknown, porDefecto = 'No se pudo completar la operación.'): string {
  const data = (err as { response?: { data?: { message?: string; detail?: string } } })?.response?.data
  return data?.message || data?.detail || porDefecto
}
