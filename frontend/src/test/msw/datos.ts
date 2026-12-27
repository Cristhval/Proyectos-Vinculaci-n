/**
 * Respuestas con la MISMA forma que devuelve el backend Django (serializers de `proyectos/serializers.py`
 * y `core.utils.api_response`). Si el backend cambia un campo, hay que cambiarlo aquí también;
 * las pruebas de integración del backend (`proyectos/tests_integracion_m1.py`) validan el otro lado.
 */
import type { RolUsuario, Usuario } from '@/types/usuarios'

export const IDS = { admin: 1, coordinador: 2, docente: 3, otroDocente: 4, estudiante: 5, directivo: 6 } as const

export function usuario(rol: RolUsuario, id: number = idPorRol(rol)): Usuario {
  return {
    id,
    user_username: rol.toLowerCase(),
    user_first_name: rol.charAt(0) + rol.slice(1).toLowerCase(),
    user_last_name: 'Prueba',
    user_email: `${rol.toLowerCase()}@unl.edu.ec`,
    codigo: `C-${id}`,
    documento_identidad: `110000000${id}`,
    carrera: null,
    rol,
    telefono: '0999999999',
    direccion: '',
    fecha_nacimiento: null,
    biografia: '',
  } as unknown as Usuario
}

function idPorRol(rol: RolUsuario): number {
  return { ADMIN: IDS.admin, COORDINADOR: IDS.coordinador, DOCENTE: IDS.docente, ESTUDIANTE: IDS.estudiante, DIRECTIVO: IDS.directivo }[rol]
}

/** Una fila de `ProyectoListSerializer`. */
export function filaProyecto(cambios: Record<string, unknown> = {}) {
  return {
    id: 10,
    codigo: 'PRJ-00010',
    titulo: 'Huertos urbanos comunitarios',
    tipo: 'VINCULACION',
    estado: 'EN_EJECUCION',
    prioridad: 'ALTA',
    carrera_nombre: 'Computación',
    responsable: IDS.docente,
    responsable_nombre: 'Docente Prueba',
    responsable_email: 'docente@unl.edu.ec',
    fecha_inicio: '2026-09-01',
    fecha_fin_planificada: '2027-03-31',
    presupuesto_aprobado: '1500.00',
    activo: true,
    imagen_portada: null,
    imagen_portada_miniatura: null,
    monitoreo_activo: false,
    actividades_count: 2,
    objetivos_count: 1,
    creado_en: '2026-09-01T10:00:00Z',
    actualizado_en: '2026-11-20T10:00:00Z',
    ...cambios,
  }
}

/** `ProyectoDetailSerializer`: `responsable` es un objeto (UsuarioSimpleSerializer). */
export function detalleProyecto(cambios: Record<string, unknown> = {}) {
  const fila = filaProyecto()
  return {
    ...fila,
    resumen: 'Huertos familiares con riego por goteo para la parroquia El Valle.',
    descripcion: '', problema: '', justificacion: '', objetivo_general: '', resultados_esperados: '',
    linea_intervencion: '', periodo_academico: '2026-2027 S1',
    carrera: { id: 1, codigo: 'CIS', nombre: 'Computación', facultad: 'Energía' },
    carreras: [{ id: 1, codigo: 'CIS', nombre: 'Computación', facultad: 'Energía' }],
    responsable: { id: IDS.docente, nombre_completo: 'Docente Prueba', email: 'docente@unl.edu.ec', rol: 'DOCENTE' },
    coordinador_academico: null, coordinador_academico_nombre: null,
    fecha_fin_real: null, direccion_ejecucion: '', estrategias_ejecucion: '', viabilidad: '',
    seguimiento_evaluacion: '', observaciones: '', imagenes: [],
    objetivos: [], actividades: [], participantes: [], presupuesto: null, beneficiarios: [],
    alineaciones: [], firmas: [], anexos: [], marco_logico: [],
    ...cambios,
  }
}

export const pagina = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results })

/** Cuerpo de `api_response(...)` del backend. */
export const respuestaApi = (success: boolean, message: string, data: unknown = null) => ({ success, message, data })
