/**
 * Respuestas del Módulo 3 con la MISMA forma que el backend (`iot/serializers.py`).
 * Las pruebas de `iot/tests_integracion_m3.py` validan el otro lado.
 */
import type { Dispositivo, Medicion } from '@/types/iot'

export function dispositivo(cambios: Partial<Dispositivo> = {}): Dispositivo {
  return {
    id: 7,
    identificador: 'esp32-maceta-01',
    nombre: 'Maceta piloto',
    descripcion: '',
    proyecto: 10,
    mide_temperatura: true,
    mide_humedad: true,
    mide_co2: true,
    activo: true,
    fecha_registro: '2026-12-01T10:00:00Z',
    fecha_baja: null,
    ultima_lectura: '2026-12-29T21:38:00Z',
    estado_conexion: 'EN_LINEA',
    estado_conexion_display: 'En línea',
    ...cambios,
  }
}

export function medicion(cambios: Partial<Medicion> = {}): Medicion {
  return {
    id: 1,
    dispositivo: 7,
    temperatura: 23.9,
    humedad: 63,
    co2: 420,
    fecha_hora: '2026-12-29T21:38:00Z',
    ...cambios,
  }
}

/** Página de DRF con las mediciones de la más reciente a la más antigua, como el backend. */
export function paginaMediciones(mediciones: Medicion[], pageSize = 10, page = 1) {
  const ordenadas = [...mediciones].sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora) || b.id - a.id)
  const inicio = (page - 1) * pageSize
  return {
    count: ordenadas.length,
    next: inicio + pageSize < ordenadas.length ? `pagina-${page + 1}` : null,
    previous: page > 1 ? `pagina-${page - 1}` : null,
    results: ordenadas.slice(inicio, inicio + pageSize),
  }
}
